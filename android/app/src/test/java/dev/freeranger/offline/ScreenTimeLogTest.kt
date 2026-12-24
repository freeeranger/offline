package dev.freeranger.offline

import android.app.Application
import android.app.usage.UsageEvents.Event
import android.app.usage.UsageStatsManager
import java.time.LocalDate
import java.time.ZoneId
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** Reads Android's log, as Robolectric keeps it. */
@RunWith(RobolectricTestRunner::class)
// Without React Native, whose libraries only run on a phone.
@Config(application = Application::class)
class ScreenTimeLogTest {
    private val app: Application = RuntimeEnvironment.getApplication()

    @Test fun readsSinceMidnight() {
        val midnight = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()
        val log = shadowOf(app.getSystemService(UsageStatsManager::class.java))
        // On from ten minutes before midnight until just after it.
        log.addEvent("android", midnight - 600_000, Event.SCREEN_INTERACTIVE)
        log.addEvent("android", midnight + 5, Event.SCREEN_NON_INTERACTIVE)
        assertEquals(5, ScreenTime.on(app, LocalDate.now()).lock)
    }

    @Test fun startsOutDark() {
        assertEquals(Theme.Dark, Theme.of(app))
        Theme.set(app, Theme.System)
        assertEquals(Theme.System, Theme.of(app))
    }
}
