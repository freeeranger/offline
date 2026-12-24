package dev.freeranger.offline

import androidx.activity.BackEventCompat
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import com.facebook.react.ReactActivity

/**
 * Back, while a page is open over the first: JavaScript moves the page along with the finger. With only the first page
 * it stays out of the way, and Android shows what's behind the app by itself.
 */
internal object BackGesture {
    enum class Phase { Start, Move, Cancel, Commit }

    /** Hears each step, with how far the finger has come from 0 to 1. Phones before Android 14, and the button, only commit. */
    @Volatile
    var listener: ((Phase, Float) -> Unit)? = null

    private val callback = object : OnBackPressedCallback(false) {
        override fun handleOnBackStarted(backEvent: BackEventCompat) = tell(Phase.Start, backEvent.progress)
        override fun handleOnBackProgressed(backEvent: BackEventCompat) = tell(Phase.Move, backEvent.progress)
        override fun handleOnBackCancelled() = tell(Phase.Cancel, 0f)
        override fun handleOnBackPressed() = tell(Phase.Commit, 1f)
    }

    private fun tell(phase: Phase, progress: Float) {
        listener?.invoke(phase, progress)
    }

    /** On the main thread. */
    fun take(yes: Boolean) {
        callback.isEnabled = yes
    }

    fun attach(activity: ReactActivity) {
        take(false)
        // React Native's own always claims back, even when it'll only close the app, and that hides Android's preview.
        // It has no way to turn that off. If this stops working, back still does, without the preview.
        runCatching {
            val field = ReactActivity::class.java.getDeclaredField("mBackPressedCallback").apply { isAccessible = true }
            (field.get(activity) as OnBackPressedCallback).remove()
        }
        follow(activity)
    }

    fun follow(activity: ComponentActivity) = activity.onBackPressedDispatcher.addCallback(activity, callback)
}
