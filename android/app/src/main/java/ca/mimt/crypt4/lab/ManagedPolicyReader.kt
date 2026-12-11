package ca.mimt.crypt4.lab

import android.content.Context
import android.content.RestrictionsManager

/** Reads the managed configuration pushed by the organization's EMM/MDM. */
internal object ManagedPolicyReader {
    fun read(context: Context): ManagedPolicy {
        val manager = context.getSystemService(Context.RESTRICTIONS_SERVICE) as? RestrictionsManager
            ?: return ManagedPolicy.UNMANAGED
        val bundle = manager.applicationRestrictions ?: return ManagedPolicy.UNMANAGED
        val values = HashMap<String, Any?>()
        for (key in ManagedPolicy.KEYS) {
            if (!bundle.containsKey(key)) continue
            @Suppress("DEPRECATION")
            values[key] = bundle.get(key)
        }
        return ManagedPolicy.from(values)
    }
}
