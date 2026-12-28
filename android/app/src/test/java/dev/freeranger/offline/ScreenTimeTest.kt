package dev.freeranger.offline

import android.app.usage.UsageEvents.Event
import org.junit.Assert.assertEquals
import org.junit.Test

class ScreenTimeTest {
    private val on = Event.SCREEN_INTERACTIVE
    private val off = Event.SCREEN_NON_INTERACTIVE

    /** From midnight at 1000 until now at 2000. */
    private fun add(vararg events: Pair<Int, Int>) =
        ScreenTime.add(events.asSequence().map { (at, type) -> Entry(at.toLong(), type, "a") }, 1000, 2000, "home")
            .run { total + home + lock }

    /** Which apps, with their screens as "app/screen". */
    private fun apps(vararg events: Triple<Int, Int, String>) = day(*events).apps
    private fun day(vararg events: Triple<Int, Int, String>) = ScreenTime.add(
        events.asSequence().map { (at, type, what) -> Entry(at.toLong(), type, what.substringBefore('/'), what.substringAfter('/')) },
        1000, 2000, "home",
    )
    private fun up(at: Int, what: String) = Triple(at, Event.ACTIVITY_RESUMED, what)
    private fun gone(at: Int, what: String) = Triple(at, Event.ACTIVITY_PAUSED, what)
    private fun screen(at: Int, type: Int) = Triple(at, type, "android/")

    @Test fun addsUpWhileOn() = assertEquals(150, add(1100 to on, 1200 to off, 1300 to on, 1350 to off))

    @Test fun countsUntilNow() = assertEquals(100, add(1900 to on))

    @Test fun startsAtMidnight() = assertEquals(50, add(400 to on, 500 to off, 900 to on, 1050 to off))

    @Test fun leavesYesterdayOut() = assertEquals(0, add(400 to on, 500 to off))

    @Test fun wasOnBeforeTheLogBegins() = assertEquals(200, add(1200 to off))

    @Test fun sameTwiceCountsOnce() = assertEquals(200, add(1100 to on, 1150 to on, 1300 to off, 1400 to off))

    @Test fun otherThingsDontMatter() = assertEquals(100, add(1100 to on, 1150 to Event.ACTIVITY_RESUMED, 1200 to off))

    @Test fun shuttingDownTurnsItOff() =
        assertEquals(150, add(1100 to on, 1200 to Event.DEVICE_SHUTDOWN, 1500 to Event.DEVICE_STARTUP, 1550 to off))

    @Test fun diedWhileOn() =
        assertEquals(100, add(1100 to on, 1150 to Event.ACTIVITY_RESUMED, 1700 to Event.DEVICE_STARTUP, 1750 to off))

    @Test fun eachAppGetsItsOwn() = assertEquals(
        mapOf("a" to 150L, "b" to 200L),
        apps(up(1100, "a/x"), gone(1200, "a/x"), up(1200, "b/x"), gone(1400, "b/x"), up(1400, "a/x"), gone(1450, "a/x")),
    )

    @Test fun movingAboutInsideAnApp() =
        assertEquals(mapOf("a" to 300L), apps(up(1100, "a/x"), gone(1200, "a/x"), up(1200, "a/y"), gone(1400, "a/y")))

    @Test fun bothOfAnAppsScreensAtOnce() =
        assertEquals(mapOf("a" to 300L), apps(up(1100, "a/x"), up(1150, "a/y"), gone(1200, "a/x"), gone(1400, "a/y")))

    @Test fun sideBySide() =
        assertEquals(mapOf("a" to 300L, "b" to 100L), apps(up(1100, "a/x"), up(1200, "b/x"), gone(1300, "b/x"), gone(1400, "a/x")))

    @Test fun openAtMidnightAndNow() =
        assertEquals(mapOf("a" to 100L, "b" to 200L), apps(up(900, "a/x"), gone(1100, "a/x"), up(1800, "b/x")))

    @Test fun onlyYesterday() = assertEquals(emptyMap<String, Long>(), apps(up(800, "a/x"), gone(900, "a/x")))

    @Test fun screenOffEndsIt() = assertEquals(
        mapOf("a" to 150L),
        // Android may say the app went away just after the screen did.
        apps(up(1100, "a/x"), screen(1200, off), gone(1201, "a/x"), screen(1300, on), up(1300, "a/x"), screen(1350, off)),
    )

    @Test fun homeAndLockScreenAreNotInTheTotal() {
        val day = day(
            screen(1100, on), up(1130, "home/x"), gone(1150, "home/x"), up(1150, "a/x"), gone(1250, "a/x"),
            up(1250, "home/x"), screen(1260, off), gone(1261, "home/x"), screen(1300, on), screen(1307, off),
        )
        assertEquals(listOf(100L, 30L, 37L), listOf(day.total, day.home, day.lock))
    }

    @Test fun sideBySideCountsOnce() =
        assertEquals(300, day(screen(1100, on), up(1100, "a/x"), up(1200, "b/x"), gone(1300, "b/x"), gone(1400, "a/x"), screen(1400, off)).total)

    private val car = "com.google.android.projection.gearhead/CarVirtualDeviceActivity"

    @Test fun drivingWithTheScreenOff() {
        val day = day(screen(1100, on), up(1110, "home/x"), up(1120, car), screen(1150, off), gone(1151, "home/x"), up(1160, car), gone(1900, car))
        assertEquals(listOf(0L, 40L, 10L), listOf(day.total, day.home, day.lock))
        assertEquals(setOf("home"), day.apps.keys)
    }

    @Test fun drivingWithTheScreenOn() {
        val day = day(screen(1100, on), up(1100, "home/x"), up(1120, car), gone(1200, "home/x"), up(1200, "a/x"), gone(1300, "a/x"), up(1300, "home/x"), screen(1500, off))
        assertEquals(listOf(100L, 300L, 0L), listOf(day.total, day.home, day.lock))
        assertEquals(mapOf("a" to 100L, "home" to 300L), day.apps)
    }

    /** From midnight at 0, as these take longer than the others. */
    private fun long(until: Long, vararg events: Triple<Int, Int, String>) = ScreenTime.add(
        events.asSequence().map { (at, type, what) -> Entry(at.toLong(), type, what.substringBefore('/'), what.substringAfter('/')) }, 0, until, "home",
    )

    @Test fun anAppOnTheCarsScreen() {
        // It stays there when the phone comes on, and is only on the phone from when it's opened there.
        val day = long(100_000, screen(0, on), screen(1000, off), up(2000, "a/car"), screen(20_000, on), up(30_000, "a/x"), gone(35_000, "a/x"), screen(50_000, off))
        assertEquals(mapOf("a" to 5000L), day.apps)
        assertEquals(listOf(5000L, 26_000L), listOf(day.total, day.lock))
    }

    @Test fun screensaver() {
        val day = long(100_000, screen(0, on), up(0, "a/x"), screen(1000, off), gone(1001, "a/x"), up(1100, "clock/dream"), screen(90_000, on), gone(90_050, "clock/dream"), up(90_050, "a/x"), screen(91_050, off))
        assertEquals(mapOf("a" to 2000L), day.apps)
        assertEquals(2000, day.total)
    }

    @Test fun comesUpJustBeforeTheScreen() {
        val day = long(10_000, screen(0, on), screen(100, off), up(4000, "call/x"), screen(4200, on), gone(9200, "call/x"), screen(9200, off))
        assertEquals(mapOf("call" to 5000L), day.apps)
        assertEquals(listOf(5000L, 100L), listOf(day.total, day.lock))
    }

    @Test fun goneAgainBeforeTheScreen() =
        assertEquals(0, long(10_000, screen(0, on), screen(100, off), up(4000, "a/x"), gone(4100, "a/x"), screen(4200, on), screen(9200, off)).total)

    @Test fun nothingInTheLog() = assertEquals(0, add())
}
