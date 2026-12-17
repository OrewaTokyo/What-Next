package app.whatnext.addon

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * One encrypted store for the whole app. The plugin, the background worker and the widget tick button all read the login, and often at the same
 * moment when the app starts after a long time. Each of them used to build its own copy, and two copies being built at once on a cold phone can
 * fail inside the Keystore. They now share one copy, built once, under a lock.
 */
object WnSecureStore {
    const val FILE = "wn_secure"
    @Volatile private var cached: SharedPreferences? = null

    @Synchronized
    fun get(ctx: Context): SharedPreferences {
        cached?.let { return it }
        val app = ctx.applicationContext
        val master = MasterKey.Builder(app).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build()
        val prefs = EncryptedSharedPreferences.create(
            app,
            FILE,
            master,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )
        cached = prefs
        return prefs
    }
}

/**
 * Keeps small secrets (the AniList login token) in Android's encrypted storage. The key that protects them lives in the
 * Android Keystore and never leaves it, so the token is not readable from the app's ordinary files or from a backup.
 *
 * Every method can fail (some phones have a broken Keystore). The app then keeps using its normal storage, so a failure here
 * never logs anybody out. Values are never written to the log.
 */
@CapacitorPlugin(name = "WnSecure")
class WnSecurePlugin : Plugin() {
    private fun store(): SharedPreferences = WnSecureStore.get(context)

    // Only the app's own "wn_" names, and nothing huge.
    private fun keyOf(call: PluginCall): String? {
        val k = call.getString("key") ?: return null
        return if (k.startsWith("wn_") && k.length <= 64) k else null
    }

    @PluginMethod
    fun get(call: PluginCall) {
        val k = keyOf(call) ?: return call.reject("bad key")
        try {
            val v = store().getString(k, null)
            val out = JSObject()
            if (v != null) out.put("value", v)
            call.resolve(out)
        } catch (e: Exception) {
            call.reject("secure store failed")
        } catch (t: Throwable) {
            call.reject("secure store failed")
        }
    }

    @PluginMethod
    fun set(call: PluginCall) {
        val k = keyOf(call) ?: return call.reject("bad key")
        val v = call.getString("value") ?: return call.reject("no value")
        if (v.length > MAX_VALUE) return call.reject("value too long")
        try {
            if (store().edit().putString(k, v).commit()) call.resolve() else call.reject("secure store failed")
        } catch (e: Exception) {
            call.reject("secure store failed")
        } catch (t: Throwable) {
            call.reject("secure store failed")
        }
    }

    @PluginMethod
    fun remove(call: PluginCall) {
        val k = keyOf(call) ?: return call.reject("bad key")
        try {
            store().edit().remove(k).commit()
            call.resolve()
        } catch (e: Exception) {
            call.reject("secure store failed")
        } catch (t: Throwable) {
            call.reject("secure store failed")
        }
    }

    companion object {
        private const val MAX_VALUE = 8192
    }
}
