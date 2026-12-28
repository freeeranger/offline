package dev.freeranger.offline

import android.app.AppOpsManager
import android.app.Application
import android.app.job.JobScheduler
import android.app.usage.UsageEvents.Event
import android.app.usage.UsageStatsManager
import android.content.ComponentName
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.net.Uri
import android.os.Process
import java.io.File
import java.time.LocalDate
import java.time.ZoneId
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.util.ReflectionHelpers

@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class HistoryTest {
    private val app: Application = RuntimeEnvironment.getApplication()
    private val log = shadowOf(app.getSystemService(UsageStatsManager::class.java))
    private val today = LocalDate.now()
    private val history = History.of(app)

    private fun install(id: String) = shadowOf(app.packageManager).run {
        installPackage(android.content.pm.PackageInfo().apply {
            packageName = id
            applicationInfo = android.content.pm.ApplicationInfo().apply { packageName = id; name = id; nonLocalizedLabel = "The $id" }
        })
        val screen = ComponentName(id, "$id.Main")
        addActivityIfNotPresent(screen)
        addIntentFilterForActivity(screen, IntentFilter(Intent.ACTION_MAIN).apply { addCategory(Intent.CATEGORY_LAUNCHER); addCategory(Intent.CATEGORY_DEFAULT) })
        setApplicationIcon(id, ColorDrawable(Color.RED))
    }

    /** So many minutes in an app, from an hour into a day. */
    private fun use(ago: Long, id: String, minutes: Long, after: Long = 0) {
        val from = today.minusDays(ago).atStartOfDay(ZoneId.systemDefault()).plusHours(1).plusMinutes(after).toInstant().toEpochMilli()
        fun add(at: Long, type: Int) = log.addEvent(ShadowEvent.of(id, "$id.Main", at, type))
        add(from, Event.SCREEN_INTERACTIVE)
        add(from, Event.ACTIVITY_RESUMED)
        add(from + minutes * 60_000, Event.ACTIVITY_PAUSED)
        add(from + minutes * 60_000, Event.SCREEN_NON_INTERACTIVE)
    }

    private object ShadowEvent {
        fun of(id: String, screen: String, at: Long, type: Int): Event =
            org.robolectric.shadows.ShadowUsageStatsManager.EventBuilder.buildEvent().setPackage(id).setClass(screen).setTimeStamp(at).setEventType(type).build()
    }

    private fun times(vararg apps: String) = history.days(apps.toList().ifEmpty { null }, today).associate { (today.toEpochDay() - it.date.toEpochDay()) to it.time / 60_000 }

    @Before fun allow() {
        shadowOf(app.getSystemService(AppOpsManager::class.java))
            .setMode(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), app.packageName, AppOpsManager.MODE_ALLOWED)
        install("chat")
        install("maps")
    }

    /** Each test has an empty phone, so none may find the last one's history. */
    @After fun forget() {
        history.close()
        ReflectionHelpers.setStaticField(History::class.java, "only", null)
    }

    @Test fun writesDownWhatAndroidRemembers() {
        use(5, "chat", 10)
        use(3, "chat", 30)
        use(3, "maps", 5, after = 40)
        use(1, "maps", 20)
        history.record(today)
        // The phone was off two days ago and four. The first day of the log may have begun before it, so that's left out.
        assertEquals(mapOf(4L to 0L, 3L to 35L, 2L to 0L, 1L to 20L, 0L to 0L), times())
        assertEquals(mapOf(4L to 0L, 3L to 30L, 2L to 0L, 1L to 0L, 0L to 0L), times("chat"))
        assertEquals(35L, times("chat", "maps", "it's")[3])
    }

    @Test fun keepsWhatAndroidForgets() {
        use(3, "chat", 10)
        use(2, "chat", 30)
        history.record(today.minusDays(1))
        org.robolectric.shadows.ShadowUsageStatsManager.reset()
        use(1, "maps", 15)
        history.record(today)
        history.record(today)
        // Yesterday began before the log now does.
        assertEquals(mapOf(2L to 30L, 0L to 0L), times())
    }

    @Test fun addsDaysUp() {
        use(4, "chat", 1)
        use(3, "chat", 30)
        use(2, "chat", 10)
        use(2, "maps", 60, after = 10)
        history.record(today)
        val both = history.between(today.minusDays(3), today, today)
        assertEquals(100L, both.total / 60_000)
        assertEquals(listOf("The maps" to 60L, "The chat" to 40L), both.apps.map { (app, time) -> app.name to time / 60_000 })
        assertEquals(30L, history.between(today.minusDays(3), today.minusDays(3), today).total / 60_000)
        assertEquals(0, history.between(today, today, today).apps.size)
    }

    @Test fun knowsWhatEachDayWentTo() {
        use(3, "chat", 1)
        use(2, "chat", 10)
        use(2, "maps", 60, after = 10)
        use(1, "maps", 0)
        history.record(today)
        shadowOf(app.packageManager).deletePackage("chat")
        val days = history.days(null, today)
        assertEquals(days.map { it.date to it.time }, history.totals(null, today).map { it.date to it.time })
        assertEquals(listOf(2L to listOf("maps" to 60L, "chat" to 10L), 1L to emptyList(), 0L to emptyList()), days.map { day ->
            (today.toEpochDay() - day.date.toEpochDay()) to day.apps.map { (id, time) -> id to time / 60_000 }
        })
        assertEquals(listOf("The maps", "The chat"), history.apps(setOf("maps", "chat", "never")).map { it.name })
        // Only one at a time has no need for it.
        assertEquals(0, history.days(listOf("maps"), today).sumOf { it.apps.size })
    }

    @Test fun stillKnowsAnAppThatIsGone() {
        use(3, "maps", 1)
        use(2, "chat", 30)
        history.record(today)
        shadowOf(app.packageManager).deletePackage("chat")
        val (found) = history.between(today.minusDays(2), today.minusDays(1), today).apps.single()
        assertEquals("The chat", found.name)
        assertTrue(File(Uri.parse(found.icon).path!!).name.startsWith("chat-"))
    }

    /** As 1.5.0-nightly.17 left it. */
    private fun older(vararg days: Triple<Long, Long, Map<String, Long>>) {
        val db = app.openOrCreateDatabase("history.db", android.content.Context.MODE_PRIVATE, null)
        db.execSQL("CREATE TABLE day (date TEXT PRIMARY KEY, total INTEGER NOT NULL, home INTEGER NOT NULL, lock INTEGER NOT NULL) WITHOUT ROWID")
        db.execSQL("CREATE TABLE time (date TEXT, app TEXT, time INTEGER NOT NULL, PRIMARY KEY (date, app)) WITHOUT ROWID")
        db.execSQL("CREATE TABLE app (id TEXT PRIMARY KEY, name TEXT NOT NULL) WITHOUT ROWID")
        for ((ago, total, apps) in days) {
            db.execSQL("INSERT INTO day VALUES (?, ?, 0, 0)", arrayOf<Any>("${today.minusDays(ago)}", total * 60_000))
            for ((id, time) in apps) {
                db.execSQL("INSERT INTO time VALUES (?, ?, ?)", arrayOf<Any>("${today.minusDays(ago)}", id, time * 60_000))
                db.execSQL("INSERT OR REPLACE INTO app VALUES (?, ?)", arrayOf(id, "The $id"))
            }
        }
        db.version = 1
        db.close()
    }

    @Test fun countsAgainWhatAndroidRemembers() {
        // Hours of driving in each. Android has forgotten the first by now, and the second began before its log does.
        older(Triple(6, 200, mapOf("chat" to 10)), Triple(3, 200, mapOf("chat" to 30)), Triple(2, 200, mapOf("chat" to 20, "maps" to 90)), Triple(1, 200, mapOf("maps" to 15)))
        use(3, "chat", 30)
        use(2, "chat", 20)
        use(1, "maps", 15)
        history.record(today)
        assertEquals(mapOf(6L to 200L, 3L to 200L, 2L to 20L, 1L to 15L, 0L to 0L), times())
        // A screensaver, by the looks of it.
        assertEquals(0L, times("maps")[2])
        history.record(today)
        assertEquals(20L, times()[2])
    }

    @Test fun keepsAppsThatAreGoneWhenCountingAgain() {
        // Uninstalled since, and so out of Android's log: that only has the screen being on.
        older(Triple(2, 200, mapOf("chat" to 20, "game" to 40)))
        use(3, "chat", 1)
        use(2, "chat", 20)
        val from = today.minusDays(2).atStartOfDay(ZoneId.systemDefault()).plusHours(5).toInstant().toEpochMilli()
        log.addEvent("android", from, Event.SCREEN_INTERACTIVE)
        log.addEvent("android", from + 45 * 60_000, Event.SCREEN_NON_INTERACTIVE)
        history.record(today)
        val day = history.between(today.minusDays(2), today.minusDays(2), today)
        assertEquals(listOf(60L, 5L), listOf(day.total / 60_000, day.lock / 60_000))
        assertEquals(listOf("The game" to 40L, "The chat" to 20L), day.apps.map { (app, time) -> app.name to time / 60_000 })
    }

    @Test fun waitsForAccess() {
        shadowOf(app.getSystemService(AppOpsManager::class.java))
            .setMode(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), app.packageName, AppOpsManager.MODE_IGNORED)
        use(3, "chat", 10)
        use(2, "chat", 30)
        history.record(today)
        assertEquals(1, times().size)
    }

    @Test fun keepsUpByItself() {
        RecordJob.keepUp(app)
        RecordJob.keepUp(app)
        val job = app.getSystemService(JobScheduler::class.java).allPendingJobs.single()
        assertTrue(job.isPeriodic && job.isPersisted)
    }
}
