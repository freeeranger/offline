package dev.freeranger.offline

import android.app.Application
import androidx.activity.BackEventCompat
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import com.facebook.react.ReactActivity
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class)
class BackGestureTest {
    @Test fun tellsEachStepWhileItIsTaken() {
        val activity = Robolectric.buildActivity(ComponentActivity::class.java).setup().get()
        val back = activity.onBackPressedDispatcher
        val steps = mutableListOf<Pair<BackGesture.Phase, Float>>()
        BackGesture.listener = { phase, progress -> steps += phase to progress }
        BackGesture.follow(activity)

        BackGesture.take(false)
        assertFalse(back.hasEnabledCallbacks())

        BackGesture.take(true)
        assertTrue(back.hasEnabledCallbacks())
        back.dispatchOnBackStarted(at(0f))
        back.dispatchOnBackProgressed(at(0.4f))
        back.dispatchOnBackCancelled()
        back.onBackPressed()
        assertEquals(
            listOf(
                BackGesture.Phase.Start to 0f, BackGesture.Phase.Move to 0.4f, BackGesture.Phase.Cancel to 0f,
                BackGesture.Phase.Commit to 1f,
            ),
            steps,
        )
    }

    /** If this fails after updating React Native, see attach. */
    @Test fun reactNativeStillHasWhatItTakesAway() {
        assertEquals(OnBackPressedCallback::class.java, ReactActivity::class.java.getDeclaredField("mBackPressedCallback").type)
    }

    private fun at(progress: Float) = BackEventCompat(0f, 0f, progress, BackEventCompat.EDGE_LEFT)
}
