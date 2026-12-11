package ca.mimt.crypt4.lab

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import org.matrix.rustcomponents.sdk.Client
import org.matrix.rustcomponents.sdk.ClientBuilder
import org.matrix.rustcomponents.sdk.Membership
import org.matrix.rustcomponents.sdk.MessageType
import org.matrix.rustcomponents.sdk.MsgLikeKind
import org.matrix.rustcomponents.sdk.Room
import org.matrix.rustcomponents.sdk.SyncListenerV2
import org.matrix.rustcomponents.sdk.SyncResponseV2
import org.matrix.rustcomponents.sdk.SyncSettingsV2
import org.matrix.rustcomponents.sdk.TaskHandle
import org.matrix.rustcomponents.sdk.TextMessageContent
import org.matrix.rustcomponents.sdk.Timeline
import org.matrix.rustcomponents.sdk.TimelineDiff
import org.matrix.rustcomponents.sdk.TimelineItem
import org.matrix.rustcomponents.sdk.TimelineItemContent
import org.matrix.rustcomponents.sdk.TimelineListener

internal data class Conversation(val id: String, val name: String, val invited: Boolean)

internal class LabSession(
    private val scope: CoroutineScope,
    private val onRooms: () -> Unit,
    private val onThread: (List<String>) -> Unit,
) {
    private var client: Client? = null
    private var sync: TaskHandle? = null
    private var room: Room? = null
    private var timeline: Timeline? = null
    private var listener: TaskHandle? = null
    private var generation = 0
    private val messages = mutableListOf<String?>()

    val connected: Boolean get() = client != null

    suspend fun connect(username: String, password: String) {
        check(client == null)
        val connection = ClientBuilder().homeserverUrl("http://127.0.0.1:8988")
            .disableWellKnownLookup(true).inMemoryStore().build()
        try {
            connection.login(username, password, "CRYPT4 Android Lab", null)
            sync = connection.syncV2(SyncSettingsV2(fullState = true), object : SyncListenerV2 {
                override fun onUpdate(response: SyncResponseV2) {
                    scope.launch { if (client === connection) onRooms() }
                }
            })
            client = connection
        } catch (error: Exception) {
            runCatching { connection.logout() }
            connection.close()
            throw error
        }
    }

    fun conversations() = client?.rooms().orEmpty().mapNotNull { handle ->
        handle.use {
            val membership = it.membership()
            when {
                it.isSpace() -> null
                membership == Membership.JOINED || membership == Membership.INVITED ->
                    Conversation(it.id(), it.displayName() ?: it.id(), membership == Membership.INVITED)
                else -> null
            }
        }
    }.sortedWith(compareByDescending<Conversation> { it.invited }.thenBy { it.name })

    suspend fun accept(id: String) {
        val invitation = client?.getRoom(id) ?: error("Missing invitation")
        invitation.use {
            check(it.membership() == Membership.INVITED)
            it.join()
        }
    }

    suspend fun open(id: String) {
        closeThread()
        val selected = client?.getRoom(id) ?: error("Missing room")
        room = selected
        try {
            check(selected.membership() == Membership.JOINED && selected.isEncrypted())
            val stream = selected.timeline()
            timeline = stream
            val version = generation
            listener = stream.addListener(object : TimelineListener {
                override fun onUpdate(diff: List<TimelineDiff>) {
                    scope.launch {
                        try {
                            if (version == generation) {
                                diff.forEach(::apply)
                                onThread(messages.filterNotNull().takeLast(100))
                            }
                        } finally {
                            diff.forEach { it.destroy() }
                        }
                    }
                }
            })
        } catch (error: Exception) {
            closeThread()
            throw error
        }
    }

    suspend fun send(body: String) {
        val selected = room ?: error("Missing room")
        val stream = timeline ?: error("Missing timeline")
        check(selected.membership() == Membership.JOINED && selected.isEncrypted())
        val message = stream.createMessageContent(MessageType.Text(TextMessageContent(body, null)))
            ?: error("Invalid message")
        message.use { stream.send(it).close() }
    }

    fun closeThread() {
        generation++
        listener?.let { it.cancel(); it.close() }
        listener = null
        timeline?.close()
        timeline = null
        room?.close()
        room = null
        messages.clear()
    }

    suspend fun disconnect() {
        closeThread()
        sync?.let { it.cancel(); it.close() }
        sync = null
        val connection = client
        client = null
        connection?.use { runCatching { it.logout() } }
    }

    private fun read(item: TimelineItem): String? {
        val event = item.asEvent() ?: return null
        try {
            val content = event.content as? TimelineItemContent.MsgLike ?: return null
            val sender = if (event.isOwn) "Vous" else event.sender
            return when (val kind = content.content.kind) {
                is MsgLikeKind.Message -> "$sender\n${kind.content.body}"
                is MsgLikeKind.UnableToDecrypt -> "$sender\nMessage chiffré en attente de clé"
                else -> null
            }
        } finally {
            event.destroy()
        }
    }

    private fun apply(diff: TimelineDiff) {
        when (diff) {
            is TimelineDiff.Append -> messages.addAll(diff.values.map(::read))
            TimelineDiff.Clear -> messages.clear()
            is TimelineDiff.PushFront -> messages.add(0, read(diff.value))
            is TimelineDiff.PushBack -> messages.add(read(diff.value))
            TimelineDiff.PopFront -> if (messages.isNotEmpty()) messages.removeAt(0) else Unit
            TimelineDiff.PopBack -> if (messages.isNotEmpty()) messages.removeAt(messages.lastIndex) else Unit
            is TimelineDiff.Insert -> messages.add(diff.index.toInt(), read(diff.value))
            is TimelineDiff.Set -> messages[diff.index.toInt()] = read(diff.value)
            is TimelineDiff.Remove -> messages.removeAt(diff.index.toInt())
            is TimelineDiff.Truncate -> messages.subList(diff.length.toInt(), messages.size).clear()
            is TimelineDiff.Reset -> {
                messages.clear()
                messages.addAll(diff.values.map(::read))
            }
        }
    }
}
