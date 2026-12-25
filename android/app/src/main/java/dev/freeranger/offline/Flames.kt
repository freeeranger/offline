package dev.freeranger.offline

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.os.SystemClock
import android.view.View
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.viewmanagers.OfflineFlameManagerDelegate
import com.facebook.react.viewmanagers.OfflineFlameManagerInterface
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.ShortBuffer

/** The shapes of a fire, frame by frame: flames.bin, which scripts/flames.mjs makes. */
internal class Flames private constructor(private val numbers: ShortBuffer) {
    private var at = 0
    private fun next() = numbers[at++].toInt()
    private fun place() = numbers[at++] / UNIT
    private fun skip(count: Int) { at += count }

    val stages = next()
    val frames = next()
    private val heights = FloatArray(stages)

    /** Where each frame starts. */
    private val starts = Array(stages) { stage ->
        heights[stage] = next() / 1000f
        IntArray(frames) {
            at.also {
                skip(3 * next())
                repeat(LAYERS) { repeat(next()) { skip(2 * next()) } }
            }
        }
    }

    private val path = Path()

    /** Standing on the middle of the bottom. The colours are from the outside in. */
    fun draw(canvas: Canvas, stage: Int, frame: Int, width: Float, height: Float, colors: IntArray, sparks: Boolean, paint: Paint) {
        at = starts[stage][frame]
        val scale = height / heights[stage]
        val bottom = height - BELOW * scale
        paint.color = colors[1]
        repeat(next()) {
            val (x, y, radius) = Triple(place(), place(), place())
            if (sparks) canvas.drawCircle(width / 2 + x * scale, bottom - y * scale, radius * scale, paint)
        }
        for (color in colors) {
            path.rewind()
            repeat(next()) { addLine(next(), width / 2, bottom, scale) }
            paint.color = color
            canvas.drawPath(path, paint)
        }
    }

    /** Goes past the points in a bow, from halfway to halfway. */
    private fun addLine(points: Int, middle: Float, bottom: Float, scale: Float) {
        val first = at
        fun x(point: Int) = middle + numbers[first + 2 * (point % points)] / UNIT * scale
        fun y(point: Int) = bottom - numbers[first + 2 * (point % points) + 1] / UNIT * scale
        path.moveTo((x(0) + x(1)) / 2, (y(0) + y(1)) / 2)
        for (point in 1..points) path.quadTo(x(point), y(point), (x(point) + x(point + 1)) / 2, (y(point) + y(point + 1)) / 2)
        path.close()
        at = first + 2 * points
    }

    companion object {
        const val LAYERS = 4
        private const val UNIT = 8192f

        /** What there is under it. */
        private const val BELOW = 0.02f

        private var only: Flames? = null

        /** Only for the main thread. */
        fun of(context: Context) = only ?: Flames(
            ByteBuffer.wrap(context.assets.open("flames.bin").use { it.readBytes() }).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer(),
        ).also { only = it }
    }
}

/** A fire. Described in specs/OfflineFlameNativeComponent.ts. */
class FlameView(context: Context) : View(context) {
    private val flames = Flames.of(context)
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val colors = IntArray(Flames.LAYERS)
    private val again = Runnable { invalidate() }

    var stage = 0
        set(value) = change { field = value.coerceIn(0, flames.stages - 1) }
    var moving = false
        set(value) = change { field = value }
    var ahead = 0f
        set(value) = change { field = value }

    fun setColor(layer: Int, color: Int?) = change { colors[layer] = color ?: Color.TRANSPARENT }

    private inline fun change(set: () -> Unit) {
        set()
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        val passed = if (moving) SystemClock.uptimeMillis() * RATE / 1000 else 0
        val frame = (passed + (ahead * flames.frames).toLong()).mod(flames.frames.toLong()).toInt()
        flames.draw(canvas, stage, frame, width.toFloat(), height.toFloat(), colors, moving, paint)
        // Nothing is drawn while it's out of sight, so then it doesn't go on either.
        removeCallbacks(again)
        if (moving) postOnAnimationDelayed(again, NEXT)
    }

    override fun onVisibilityAggregated(isVisible: Boolean) {
        super.onVisibilityAggregated(isVisible)
        if (isVisible) invalidate()
    }

    override fun onDetachedFromWindow() {
        removeCallbacks(again)
        super.onDetachedFromWindow()
    }

    private companion object {
        /** Frames a second. */
        const val RATE = 30L

        /** A little less than a frame, as it then waits for the screen. */
        const val NEXT = 28L
    }
}

@ReactModule(name = FlameManager.NAME)
class FlameManager : SimpleViewManager<FlameView>(), OfflineFlameManagerInterface<FlameView> {
    private val delegate: ViewManagerDelegate<FlameView> = OfflineFlameManagerDelegate(this)

    override fun getDelegate() = delegate
    override fun getName() = NAME
    override fun createViewInstance(context: ThemedReactContext) = FlameView(context)

    override fun setStage(view: FlameView, value: Int) { view.stage = value }
    override fun setOuter(view: FlameView, value: Int?) = view.setColor(0, value)
    override fun setMiddle(view: FlameView, value: Int?) = view.setColor(1, value)
    override fun setInner(view: FlameView, value: Int?) = view.setColor(2, value)
    override fun setCore(view: FlameView, value: Int?) = view.setColor(3, value)
    override fun setMoving(view: FlameView, value: Boolean) { view.moving = value }
    override fun setAhead(view: FlameView, value: Float) { view.ahead = value }

    companion object {
        const val NAME = "OfflineFlame"
    }
}
