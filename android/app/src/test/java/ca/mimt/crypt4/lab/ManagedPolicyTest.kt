package ca.mimt.crypt4.lab

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ManagedPolicyTest {
    @Test
    fun noRestrictionsMeansUnmanagedAndAllowed() {
        val policy = ManagedPolicy.from(emptyMap())
        assertEquals(ManagedPolicy.UNMANAGED, policy)
        assertFalse(policy.managed)
        assertEquals(ManagedPolicy.Gate.Allowed, policy.gate(versionCode = 1, deviceSecure = false))
        assertFalse(policy.inactivityExpired(stoppedAtMs = 0, nowMs = Long.MAX_VALUE))
    }

    @Test
    fun unknownKeysAloneDoNotMarkTheDeviceManaged() {
        assertEquals(ManagedPolicy.UNMANAGED, ManagedPolicy.from(mapOf("something_else" to true)))
    }

    @Test
    fun validValuesAreRead() {
        val policy = ManagedPolicy.from(
            mapOf(
                "organization_id" to "acme-ca.01",
                "organization_name" to "  Acme Inc.  ",
                "require_device_lock" to true,
                "minimum_version_code" to 3,
                "inactivity_lock_minutes" to 15,
                "support_contact" to "securite@acme.example",
            ),
        )
        assertTrue(policy.managed)
        assertEquals("acme-ca.01", policy.organizationId)
        assertEquals("Acme Inc.", policy.organizationName)
        assertTrue(policy.requireDeviceLock)
        assertEquals(3, policy.minimumVersionCode)
        assertEquals(15, policy.inactivityLockMinutes)
        assertEquals("securite@acme.example", policy.supportContact)
    }

    @Test
    fun invalidValuesFallBackToSafeDefaults() {
        val policy = ManagedPolicy.from(
            mapOf(
                "organization_id" to "acme/../x",
                "organization_name" to "Acme\nInjected",
                "require_device_lock" to "true",
                "minimum_version_code" to -5,
                "inactivity_lock_minutes" to 100_000,
                "support_contact" to "x".repeat(201),
            ),
        )
        assertTrue(policy.managed)
        assertNull(policy.organizationId)
        assertNull(policy.organizationName)
        assertFalse("a string is not a boolean", policy.requireDeviceLock)
        assertEquals(0, policy.minimumVersionCode)
        assertEquals(0, policy.inactivityLockMinutes)
        assertNull(policy.supportContact)
    }

    @Test
    fun outdatedBuildIsBlockedBeforeAnyOtherCheck() {
        val policy = ManagedPolicy(managed = true, minimumVersionCode = 2, requireDeviceLock = true)
        assertEquals(
            ManagedPolicy.Gate.Blocked(ManagedPolicy.Reason.UPDATE_REQUIRED),
            policy.gate(versionCode = 1, deviceSecure = false),
        )
        assertEquals(
            ManagedPolicy.Gate.Blocked(ManagedPolicy.Reason.DEVICE_LOCK_REQUIRED),
            policy.gate(versionCode = 2, deviceSecure = false),
        )
        assertEquals(ManagedPolicy.Gate.Allowed, policy.gate(versionCode = 2, deviceSecure = true))
    }

    @Test
    fun inactivityLockExpiresAtTheThresholdAndFailsClosedOnClockRollback() {
        val policy = ManagedPolicy(managed = true, inactivityLockMinutes = 5)
        val stopped = 1_000_000L
        assertFalse(policy.inactivityExpired(null, stopped))
        assertFalse(policy.inactivityExpired(stopped, stopped + 5 * 60_000L - 1))
        assertTrue(policy.inactivityExpired(stopped, stopped + 5 * 60_000L))
        assertTrue(policy.inactivityExpired(stopped, stopped - 1))
    }
}
