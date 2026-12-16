package ca.mimt.crypt4.lab

/**
 * Enterprise policy pushed by the organization's EMM/MDM through Android
 * "managed configurations" (app restrictions, declared in res/xml/app_restrictions.xml).
 *
 * Pure Kotlin on purpose: no Android types, so it is unit-tested on the JVM.
 * Every value is validated; anything invalid falls back to the safe default.
 * Policy can only make the app stricter: it cannot turn off FLAG_SECURE or the
 * encrypted-room-only rule, and it never touches device identifiers.
 */
internal data class ManagedPolicy(
    val managed: Boolean = false,
    val organizationId: String? = null,
    val organizationName: String? = null,
    val requireDeviceLock: Boolean = false,
    val minimumVersionCode: Int = 0,
    val inactivityLockMinutes: Int = 0,
    val supportContact: String? = null,
) {
    enum class Reason { UPDATE_REQUIRED, DEVICE_LOCK_REQUIRED }

    sealed interface Gate {
        data object Allowed : Gate
        data class Blocked(val reason: Reason) : Gate
    }

    /** Whether this installation may be used right now. Update check first: an outdated build is never trusted. */
    fun gate(versionCode: Int, deviceSecure: Boolean): Gate = when {
        versionCode < minimumVersionCode -> Gate.Blocked(Reason.UPDATE_REQUIRED)
        requireDeviceLock && !deviceSecure -> Gate.Blocked(Reason.DEVICE_LOCK_REQUIRED)
        else -> Gate.Allowed
    }

    /**
     * True when the app was in the background at least [inactivityLockMinutes].
     * A clock that moved backwards is treated as expired (fail closed).
     */
    fun inactivityExpired(stoppedAtMs: Long?, nowMs: Long): Boolean {
        if (inactivityLockMinutes <= 0 || stoppedAtMs == null) return false
        val elapsed = nowMs - stoppedAtMs
        return elapsed < 0 || elapsed >= inactivityLockMinutes * 60_000L
    }

    companion object {
        const val KEY_ORGANIZATION_ID = "organization_id"
        const val KEY_ORGANIZATION_NAME = "organization_name"
        const val KEY_REQUIRE_DEVICE_LOCK = "require_device_lock"
        const val KEY_MINIMUM_VERSION_CODE = "minimum_version_code"
        const val KEY_INACTIVITY_LOCK_MINUTES = "inactivity_lock_minutes"
        const val KEY_SUPPORT_CONTACT = "support_contact"

        val KEYS = setOf(
            KEY_ORGANIZATION_ID, KEY_ORGANIZATION_NAME, KEY_REQUIRE_DEVICE_LOCK,
            KEY_MINIMUM_VERSION_CODE, KEY_INACTIVITY_LOCK_MINUTES, KEY_SUPPORT_CONTACT,
        )
        const val MAX_INACTIVITY_MINUTES = 1440
        private val organizationIdPattern = Regex("^[A-Za-z0-9._-]{1,64}$")

        val UNMANAGED = ManagedPolicy()

        /** Builds a policy from the raw restriction values (Bundle contents). Unknown keys are ignored. */
        fun from(values: Map<String, Any?>): ManagedPolicy {
            if (values.keys.none { it in KEYS }) return UNMANAGED
            return ManagedPolicy(
                managed = true,
                organizationId = text(values[KEY_ORGANIZATION_ID], 64)?.takeIf { organizationIdPattern.matches(it) },
                organizationName = text(values[KEY_ORGANIZATION_NAME], 120),
                requireDeviceLock = values[KEY_REQUIRE_DEVICE_LOCK] == true,
                minimumVersionCode = (values[KEY_MINIMUM_VERSION_CODE] as? Int)?.takeIf { it >= 0 } ?: 0,
                inactivityLockMinutes = (values[KEY_INACTIVITY_LOCK_MINUTES] as? Int)
                    ?.takeIf { it in 0..MAX_INACTIVITY_MINUTES } ?: 0,
                supportContact = text(values[KEY_SUPPORT_CONTACT], 200),
            )
        }

        /** Trimmed single-line text without control characters, or null when blank, too long or not a string. */
        private fun text(value: Any?, max: Int): String? {
            val raw = (value as? String)?.trim() ?: return null
            if (raw.isEmpty() || raw.length > max || raw.any { it.isISOControl() }) return null
            return raw
        }
    }
}
