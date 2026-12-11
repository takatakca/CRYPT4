package ca.mimt.crypt4.lab

import android.app.Activity
import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.text.InputFilter
import android.text.InputType
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

class MainActivity : Activity() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val session = LabSession(scope, ::showRooms, ::showThread)
    private var roomList: LinearLayout? = null
    private var threadList: LinearLayout? = null
    private lateinit var status: TextView
    private lateinit var content: LinearLayout
    private var processing = false
    private var policy = ManagedPolicy.UNMANAGED
    private var blocked = false
    private var stoppedAt: Long? = null
    private val policyChanged = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            policy = ManagedPolicyReader.read(this@MainActivity)
            applyPolicy()
        }
    }

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        // Always on: managed policy can add restrictions but never remove this one.
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        policy = ManagedPolicyReader.read(this)
        if (gateAllows()) login() else block()
    }

    override fun onStart() {
        super.onStart()
        val filter = IntentFilter(Intent.ACTION_APPLICATION_RESTRICTIONS_CHANGED)
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(policyChanged, filter, Context.RECEIVER_NOT_EXPORTED)
        else registerReceiver(policyChanged, filter)
        policy = ManagedPolicyReader.read(this)
        val expired = policy.inactivityExpired(stoppedAt, SystemClock.elapsedRealtime())
        stoppedAt = null
        if (expired && !blocked && session.connected) {
            scope.launch { session.disconnect() }
            login()
            status.text = getString(R.string.inactivity_signed_out)
        }
        applyPolicy()
    }

    override fun onStop() {
        unregisterReceiver(policyChanged)
        // Monotonic clock: unaffected by wall-clock changes.
        stoppedAt = SystemClock.elapsedRealtime()
        super.onStop()
    }

    private fun installedVersionCode(): Int {
        val info = packageManager.getPackageInfo(packageName, 0)
        return if (Build.VERSION.SDK_INT >= 28) info.longVersionCode.toInt() else @Suppress("DEPRECATION") info.versionCode
    }

    private fun gateAllows(): Boolean {
        val secure = getSystemService(KeyguardManager::class.java)?.isDeviceSecure ?: false
        return policy.gate(installedVersionCode(), secure) == ManagedPolicy.Gate.Allowed
    }

    /** Re-evaluates the policy: blocks (closing the session) or lifts a block. */
    private fun applyPolicy() {
        val allowed = gateAllows()
        if (!allowed) block()
        else if (blocked) {
            blocked = false
            login()
        }
    }

    private fun block() {
        val secure = getSystemService(KeyguardManager::class.java)?.isDeviceSecure ?: false
        val gate = policy.gate(installedVersionCode(), secure) as? ManagedPolicy.Gate.Blocked ?: return
        if (!blocked) scope.launch { session.disconnect() }
        blocked = true
        page(getString(R.string.blocked_title))
        content.addView(label(getString(
            if (gate.reason == ManagedPolicy.Reason.UPDATE_REQUIRED) R.string.blocked_update else R.string.blocked_device_lock,
        )))
        managedNotice()
        policy.supportContact?.let { content.addView(label(getString(R.string.blocked_support, it))) }
    }

    private fun managedNotice() {
        if (!policy.managed) return
        val text = policy.organizationName?.let { getString(R.string.managed_by, it) } ?: getString(R.string.managed_generic)
        content.addView(label(text, 14f))
    }

    override fun onDestroy() {
        scope.cancel()
        CoroutineScope(Dispatchers.Main).launch { session.disconnect() }
        super.onDestroy()
    }

    private fun label(text: String, size: Float = 16f) = TextView(this).apply {
        this.text = text
        textSize = size
        setTextColor(Color.rgb(234, 244, 255))
        val vertical = (resources.displayMetrics.density * 6).toInt()
        setPadding(0, vertical, 0, vertical)
    }

    private fun field(name: String, limit: Int) = EditText(this).apply {
        hint = name
        setSingleLine(true)
        contentDescription = name
        isSaveEnabled = false
        filters = arrayOf(InputFilter.LengthFilter(limit))
    }

    private fun action(text: String, use: suspend () -> Unit) = Button(this).apply {
        this.text = text
        isAllCaps = false
        setOnClickListener {
            if (processing) return@setOnClickListener
            processing = true
            isEnabled = false
            scope.launch {
                try {
                    use()
                } catch (error: CancellationException) {
                    throw error
                } catch (_: Exception) {
                    status.text = "L’action a échoué. Vérifiez le serveur et les accès du laboratoire."
                } finally {
                    processing = false
                    isEnabled = true
                }
            }
        }
    }

    private fun page(title: String) {
        roomList = null
        threadList = null
        val padding = (resources.displayMetrics.density * 24).toInt()
        content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(padding, padding * 2, padding, padding)
            setBackgroundColor(Color.rgb(6, 17, 31))
        }
        content.addView(label("MIMT · CRYPT4 LAB", 14f))
        content.addView(label(title, 28f))
        status = label("").apply { accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE }
        content.addView(status)
        setContentView(content)
    }

    private fun list() = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        val scrolling = ScrollView(this@MainActivity)
        scrolling.addView(this)
        content.addView(scrolling, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f))
    }

    private fun login() {
        page("Messagerie de laboratoire")
        managedNotice()
        content.addView(label("Connexion locale par USB. Utilisez les comptes fictifs du test."))
        val username = field("Nom d’utilisateur", 120)
        val password = field("Mot de passe de test", 240).apply {
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_NO
        }
        content.addView(username)
        content.addView(password)
        content.addView(action("Se connecter") {
            val secret = password.text.toString()
            password.text.clear()
            session.connect(username.text.toString().trim(), secret)
            rooms()
        })
    }

    private fun rooms() {
        page("Conversations")
        content.addView(action("Se déconnecter") {
            session.disconnect()
            login()
        })
        roomList = list()
        showRooms()
    }

    private fun showRooms() {
        val list = roomList ?: return
        list.removeAllViews()
        val conversations = session.conversations()
        if (conversations.isEmpty()) list.addView(label("En attente d’une invitation."))
        for (conversation in conversations) {
            val name = if (conversation.invited) "Accepter · ${conversation.name}" else conversation.name
            list.addView(action(name) {
                if (conversation.invited) session.accept(conversation.id) else thread(conversation)
            })
        }
    }

    private suspend fun thread(conversation: Conversation) {
        page(conversation.name)
        content.addView(action("Toutes les conversations") {
            session.closeThread()
            rooms()
        })
        threadList = list()
        val message = field("Message", 4000)
        content.addView(message)
        content.addView(action("Envoyer le message chiffré") {
            val body = message.text.toString().trim()
            if (body.isNotEmpty()) {
                session.send(body)
                message.text.clear()
            }
        })
        try {
            session.open(conversation.id)
        } catch (error: Exception) {
            rooms()
            throw error
        }
    }

    private fun showThread(messages: List<String>) {
        val list = threadList ?: return
        list.removeAllViews()
        for (message in messages) list.addView(label(message))
    }
}
