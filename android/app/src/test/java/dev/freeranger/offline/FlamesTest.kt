package dev.freeranger.offline

import android.app.Application
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.view.View
import androidx.core.graphics.createBitmap
import com.facebook.react.viewmanagers.OfflineFlameManagerDelegate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class FlamesTest {
    private val app: Application = RuntimeEnvironment.getApplication()
    private val colors = listOf(0xFFE23A12, 0xFFFF7A1A, 0xFFFFC83D, 0xFFFFF1BF).map { it.toInt() }

    private fun flame(stage: Int, ahead: Float) = FlameView(app).also {
        colors.forEachIndexed(it::setColor)
        it.stage = stage
        it.ahead = ahead
        val exactly = { size: Int -> View.MeasureSpec.makeMeasureSpec(size, View.MeasureSpec.EXACTLY) }
        it.measure(exactly(270), exactly(300))
        it.layout(0, 0, 270, 300)
    }

    private fun picture(view: View): Bitmap = createBitmap(view.width, view.height).also { view.draw(Canvas(it)) }

    @Test fun everyFrameIsAWholeFlame() {
        val flames = Flames.of(app)
        assertEquals(5 to 108, flames.stages to flames.frames)
        for (stage in 0 until flames.stages) for (frame in 0 until flames.frames step 9) {
            val picture = picture(flame(stage, frame / 108f + 0.001f))
            val at = "stage $stage, frame $frame"
            // The core is where src/flames.ts has the number, and it's wrapped in the others.
            assertEquals(at, colors[3], picture.getPixel(135, 300 - (300 * listOf(0.287, 0.272, 0.257, 0.245, 0.235)[stage]).toInt()))
            val below = (299 downTo 0).map { picture.getPixel(135, it) }.filter { it in colors }.distinct()
            assertEquals(at, colors, below)
            // None of it is cut off.
            for (y in 0 until 300) for (x in listOf(0, 269)) assertEquals("$at, at $x $y", 0, Color.alpha(picture.getPixel(x, y)))
            for (x in 0 until 270) assertEquals("$at, at the top", 0, Color.alpha(picture.getPixel(x, 0)))
        }
    }

    @Test fun staysStillUnlessItsMoving() {
        val still = flame(2, 0.3f)
        assertTrue(picture(still).sameAs(picture(still)))
        assertFalse(picture(still).sameAs(picture(flame(2, 0.6f))))
        // All the way round is where it began, and there's nothing past the last stage.
        assertTrue(picture(still).sameAs(picture(flame(2, 1.3f))))
        assertTrue(picture(flame(4, 0f)).sameAs(picture(flame(9, 0f))))
    }

    @Test fun takesWhatJavaScriptGives() {
        val view = flame(0, 0f)
        val delegate = OfflineFlameManagerDelegate(FlameManager())
        // Numbers come as doubles, and colours as numbers.
        listOf("outer", "middle", "inner", "core").forEachIndexed { at, name -> delegate.setProperty(view, name, colors[at].toDouble()) }
        delegate.setProperty(view, "stage", 2.0)
        delegate.setProperty(view, "ahead", 0.3)
        delegate.setProperty(view, "moving", false)
        assertTrue(picture(view).sameAs(picture(flame(2, 0.3f))))
        delegate.setProperty(view, "moving", true)
        assertTrue(view.moving)
    }
}
