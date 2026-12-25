package dev.freeranger.offline

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContract
import androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.bridge.WritableMap
import dev.freeranger.updates.Channel
import dev.freeranger.updates.Mode
import dev.freeranger.updates.Status
import dev.freeranger.updates.Updates
import java.time.LocalDate
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.launch

/** What the JavaScript side can't do itself. Described in specs/NativeOffline.ts. */
class OfflineModule(private val context: ReactApplicationContext) : NativeOfflineSpec(context) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private var following: Job? = null

    init {
        // The first time takes a moment, so it's better done before anyone opens the history.
        scope.launch(Dispatchers.IO) { runCatching { History.of(context).record(LocalDate.now()) } }
    }

    override fun getTheme() = Theme.of(context).name

    override fun setTheme(theme: String) = Theme.set(context, Theme.valueOf(theme))

    override fun hasUsageAccess() = ScreenTime.allowed(context)

    override fun openUsageAccess() {
        // Most phones go straight to this app's switch; the others only know the whole list.
        if (!open(Settings.ACTION_USAGE_ACCESS_SETTINGS, itself = true)) open(Settings.ACTION_USAGE_ACCESS_SETTINGS, itself = false)
    }

    override fun openAppInfo() {
        open(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, itself = true)
    }

    private fun open(action: String, itself: Boolean): Boolean {
        val intent = Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        if (itself) intent.data = Uri.fromParts("package", context.packageName, null)
        return try {
            context.startActivity(intent)
            true
        } catch (_: ActivityNotFoundException) {
            false
        }
    }

    override fun getScreenTimeToday(promise: Promise) = answer(promise) { ScreenTime.on(context, LocalDate.now()).total.toDouble() }

    override fun getDays(from: String, to: String, promise: Promise) = answer(promise) {
        val today = LocalDate.now()
        val (first, last) = LocalDate.parse(from.ifEmpty { "$today" }) to LocalDate.parse(to.ifEmpty { "$today" })
        val day = History.of(context).between(first, last, today)
        val apps = Arguments.createArray()
        for ((app, time) in day.apps) apps.pushMap(describe(app).apply { putDouble("time", time.toDouble()) })
        Arguments.createMap().apply {
            putDouble("total", day.total.toDouble())
            putDouble("home", day.home.toDouble())
            putDouble("lock", day.lock.toDouble())
            putArray("apps", apps)
        }
    }

    override fun getHistory(apps: ReadableArray?, promise: Promise) = answer(promise) {
        val history = History.of(context)
        val today = LocalDate.now()
        history.record(today)
        val past = history.days(apps?.let(::ids), today)
        val days = Arguments.createArray()
        for (day in past) {
            val times = Arguments.createArray()
            for ((id, time) in day.apps) {
                times.pushMap(Arguments.createMap().apply {
                    putString("id", id)
                    putDouble("time", time.toDouble())
                })
            }
            days.pushMap(Arguments.createMap().apply {
                putString("date", "${day.date}")
                putDouble("time", day.time.toDouble())
                putArray("apps", times)
            })
        }
        val known = Arguments.createArray()
        for (app in history.apps(past.flatMapTo(LinkedHashSet()) { day -> day.apps.map { it.first } })) known.pushMap(describe(app))
        Arguments.createMap().apply {
            putArray("days", days)
            putArray("apps", known)
        }
    }

    override fun getTotals(apps: ReadableArray?, promise: Promise) = answer(promise) {
        val history = History.of(context)
        val today = LocalDate.now()
        history.record(today)
        Arguments.createArray().apply {
            for (day in history.totals(apps?.let(::ids), today)) {
                pushMap(Arguments.createMap().apply {
                    putString("date", "${day.date}")
                    putDouble("time", day.time.toDouble())
                })
            }
        }
    }

    private fun ids(apps: ReadableArray) = List(apps.size()) { apps.getString(it).orEmpty() }

    override fun getApps(promise: Promise) = answer(promise) {
        Arguments.createArray().apply { for (app in Apps.all(context)) pushMap(describe(app)) }
    }

    private fun describe(app: App): WritableMap = Arguments.createMap().apply {
        putString("id", app.id)
        putString("name", app.name)
        putString("icon", app.icon)
        putString("kind", app.kind)
        putString("color", Apps.color(app.icon))
    }

    override fun getCategories(): String = context.settings.getString("categories", null).orEmpty()

    override fun saveCategories(categories: String) = context.settings.edit().putString("categories", categories).apply()

    override fun takeBack(yes: Boolean) {
        BackGesture.listener = { phase, progress ->
            emitOnBack(Arguments.createMap().apply {
                putString("phase", phase.name)
                putDouble("progress", progress.toDouble())
            })
        }
        UiThreadUtil.runOnUiThread { BackGesture.take(yes) }
    }

    override fun openApps(ids: ReadableArray, promise: Promise) = answer(promise) {
        Pictures.ofApps(context, ids(ids))?.let(::describe)
    }

    private val photo = Asking(PickVisualMedia()) { uri: Uri?, promise ->
        if (uri == null) promise.resolve(null) else answer(promise) { describe(Pictures.ofPhoto(context, uri)) }
    }

    override fun openPhoto(promise: Promise) = photo.ask(PickVisualMediaRequest(PickVisualMedia.ImageOnly), promise)

    override fun closePicture() = Pictures.close(context)

    override fun colorAt(x: Double, y: Double) = Pictures.colorAt(x, y).orEmpty()

    private val screen = Asking(EyeDropper()) { color, promise -> promise.resolve(color) }

    override fun hasScreenPicker() = EyeDropper.isHere(context)

    override fun pickFromScreen(promise: Promise) = screen.ask(Unit, promise)

    private fun describe(picture: Picture): WritableMap = Arguments.createMap().apply {
        putString("uri", picture.uri.toString())
        putInt("width", picture.width)
        putInt("height", picture.height)
    }

    /** Another app's screen that answers one question. */
    private inner class Asking<Question, Answer>(contract: ActivityResultContract<Question, Answer>, private val answered: (Answer, Promise) -> Unit) {
        private var waiting: Promise? = null
        private val launcher: ActivityResultLauncher<Question> by lazy {
            context.registerForActivityResult(this@OfflineModule, contract, { answer -> end { answered(answer, it) } }, { end { promise -> promise.resolve(null) } })
        }

        fun ask(question: Question, promise: Promise) {
            UiThreadUtil.runOnUiThread {
                end { it.resolve(null) }
                waiting = promise
                // An update would close the app that's waiting for the answer.
                Updates.hold.value = true
                launcher.launch(question)
            }
        }

        private fun end(tell: (Promise) -> Unit) {
            Updates.hold.value = false
            waiting?.let(tell)
            waiting = null
        }
    }

    private fun answer(promise: Promise, read: () -> Any?) {
        scope.launch(Dispatchers.IO) {
            try {
                promise.resolve(read())
            } catch (e: Exception) {
                promise.reject("offline", e)
            }
        }
    }

    override fun getUpdates(): WritableMap {
        // From here on, as there's nobody to tell before JavaScript has asked.
        if (following == null) {
            following = scope.launch {
                combine(Updates.status, Updates.mode, Updates.channel) { status, mode, channel -> describe(status, mode, channel) }
                    .collect(::emitOnUpdatesChange)
            }
        }
        return describe(Updates.status.value, Updates.mode.value, Updates.channel.value)
    }

    private fun describe(status: Status, mode: Mode, channel: Channel): WritableMap = Arguments.createMap().apply {
        putBoolean("on", Updates.on)
        putString("version", Updates.version)
        putString("mode", mode.name)
        putString("channel", channel.name)
        putString("status", status.text(context).orEmpty())
        putBoolean("busy", status.busy)
        putBoolean("ready", status is Status.Ready)
    }

    override fun setUpdateMode(mode: String) = Updates.setMode(Mode.valueOf(mode))

    override fun setUpdateChannel(channel: String) = Updates.setChannel(Channel.valueOf(channel))

    override fun checkForUpdate() = Updates.check()

    override fun installUpdate() = Updates.update()

    override fun invalidate() {
        BackGesture.listener = null
        Updates.hold.value = false
        Pictures.close(context)
        scope.cancel()
        super.invalidate()
    }
}
