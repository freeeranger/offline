package dev.freeranger.offline

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.os.Process
import java.time.LocalDate
import java.time.ZoneId
import java.util.concurrent.TimeUnit

/**
 * How long the screen was on with an app up ([total]), with only the home screen ([home]), and with neither, which is
 * the lock screen ([lock]). [apps] has how long each was up, by its package name.
 */
internal class Day(val total: Long, val home: Long, val lock: Long, val apps: Map<String, Long>)

/** One line of Android's log: when, which of [UsageEvents.Event], and for an app's screen whose it is and its name. */
internal class Entry(val at: Long, val type: Int, val app: String = "", val screen: String = "")

/** Reads and adds up the log Android keeps for a few days. */
internal object ScreenTime {
    /**
     * Android Auto. For as long as the phone is in the car it's up on the car's screen, and the log doesn't say on which
     * screen something is.
     */
    private const val CAR = "com.google.android.projection.gearhead"

    /** An app that comes up together with the screen may be in the log just before it. */
    private const val JUST = 5_000L

    fun allowed(context: Context): Boolean {
        val ops = context.getSystemService(AppOpsManager::class.java)
        return ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName) ==
            AppOpsManager.MODE_ALLOWED
    }

    /** All of a day, or of today so far. Blocks. */
    fun on(context: Context, date: LocalDate): Day {
        val from = start(date)
        val until = minOf(start(date.plusDays(1)), System.currentTimeMillis())
        // From the day before, to know what was on at midnight.
        val log = context.getSystemService(UsageStatsManager::class.java)
            .queryEvents(from - TimeUnit.DAYS.toMillis(1), until) ?: return Day(0, 0, 0, emptyMap())
        val entries = sequence {
            val event = UsageEvents.Event()
            while (log.getNextEvent(event)) {
                yield(Entry(event.timeStamp, event.eventType, event.packageName.orEmpty(), event.className.orEmpty()))
            }
        }
        return add(entries, from, until, Apps.home(context.packageManager))
    }

    /** Whether the log still has all of a day: it does if it has anything from before. */
    fun remembers(context: Context, date: LocalDate): Boolean {
        val stats = context.getSystemService(UsageStatsManager::class.java)
        // Nearly always the day before does. The phone may have been off for longer, though.
        return (1L..7L).any { stats.queryEvents(start(date.minusDays(it)), start(date.minusDays(it - 1)))?.hasNextEvent() == true }
    }

    private fun start(date: LocalDate) = date.atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()

    /** What happened between [from] and [until], on a phone whose home screen is [home]. */
    fun add(entries: Sequence<Entry>, from: Long, until: Long, home: String?): Day {
        var inApps = 0L
        var atHome = 0L
        var locked = 0L

        /** Null until the log says something about it. [unsure] is how long that took. */
        var on: Boolean? = null
        var unsure = 0L
        var last = from

        val apps = HashMap<String, Long>()
        // An app is up while any of its screens is. More than one app can be, side by side.
        val screens = HashMap<String, MutableSet<String>>()
        val upSince = HashMap<String, Long>()
        // What came up while the screen was off, and when. It isn't on this screen: it's a screensaver, or in the car.
        val unseen = HashMap<String, Long>()

        /** Counts the time since the last entry as what was going on during it. */
        fun pass(at: Long) {
            val time = (at - maxOf(last, from)).coerceAtLeast(0)
            last = at
            when {
                upSince.keys.any { it != home } -> inApps += time
                upSince.isNotEmpty() -> atHome += time
                on == true -> locked += time
                on == null -> unsure += time
            }
        }

        fun close(app: String, at: Long) {
            screens.remove(app)
            unseen.remove(app)
            val time = at - maxOf(upSince.remove(app) ?: return, from)
            if (time > 0) apps[app] = (apps[app] ?: 0) + time
        }

        fun off(at: Long) {
            upSince.keys.toList().forEach { close(it, at) }
            screens.clear()
            unseen.clear()
            on = false
        }

        for (entry in entries) {
            if (entry.type == UsageEvents.Event.DEVICE_STARTUP) {
                // If it died without a word, it was on until the last thing it wrote down. It starts with the screen on.
                off(last)
                last = entry.at
                on = true
                continue
            }
            pass(entry.at)
            if (entry.app == CAR) continue
            when (entry.type) {
                UsageEvents.Event.ACTIVITY_RESUMED -> {
                    screens.getOrPut(entry.app) { HashSet() }.add(entry.screen)
                    if (on == false) unseen[entry.app] = entry.at else upSince.putIfAbsent(entry.app, entry.at)
                }
                UsageEvents.Event.ACTIVITY_PAUSED -> {
                    val up = screens[entry.app]
                    if (up != null && up.remove(entry.screen) && up.isEmpty()) close(entry.app, entry.at)
                }
                UsageEvents.Event.SCREEN_INTERACTIVE -> {
                    for ((app, at) in unseen) if (entry.at - at <= JUST) upSince[app] = entry.at else screens.remove(app)
                    unseen.clear()
                    on = true
                }
                UsageEvents.Event.SCREEN_NON_INTERACTIVE, UsageEvents.Event.DEVICE_SHUTDOWN -> {
                    // The first the log knows: it was on from before.
                    if (on == null) locked += unsure
                    off(entry.at)
                }
            }
        }
        pass(until)
        off(until)
        return Day(inApps, atHome, locked, apps)
    }
}
