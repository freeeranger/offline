package dev.freeranger.offline

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorSpace
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import androidx.activity.result.contract.ActivityResultContract
import androidx.core.graphics.createBitmap
import java.io.File
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.sqrt

/** A picture to take colours from, and where to find it. */
internal class Picture(val uri: Uri, val width: Int, val height: Int)

/** Reads colours from the last picture that was opened: that's the one on the screen. */
internal object Pictures {
    private const val APPS = 768
    private const val LONGEST = 1600

    @Volatile private var open: Bitmap? = null

    /** The apps' own pictures, in rows. Null without any. */
    fun ofApps(context: Context, ids: List<String>): Picture? {
        val icons = ids.mapNotNull {
            try {
                context.packageManager.getApplicationIcon(it)
            } catch (_: PackageManager.NameNotFoundException) {
                null
            }
        }
        if (icons.isEmpty()) return null
        val columns = ceil(sqrt(icons.size.toDouble())).toInt()
        val cell = APPS / columns
        val gap = if (columns == 1) 0 else cell / 12
        val bitmap = createBitmap(cell * columns, cell * ceil(icons.size / columns.toDouble()).toInt())
        val canvas = Canvas(bitmap)
        icons.forEachIndexed { at, icon ->
            val left = at % columns * cell
            val top = at / columns * cell
            icon.setBounds(left + gap, top + gap, left + cell - gap, top + cell - gap)
            icon.draw(canvas)
        }
        return open(context, bitmap)
    }

    /** Photos can be far too big to draw magnified, so what's shown is a smaller copy. */
    fun ofPhoto(context: Context, uri: Uri): Picture {
        val bitmap = ImageDecoder.decodeBitmap(ImageDecoder.createSource(context.contentResolver, uri)) { decoder, info, _ ->
            // To read from, in the colours that hex means.
            decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
            decoder.setTargetColorSpace(ColorSpace.get(ColorSpace.Named.SRGB))
            val (width, height) = info.size.width to info.size.height
            val longest = max(width, height)
            if (longest > LONGEST) decoder.setTargetSize(max(1, width * LONGEST / longest), max(1, height * LONGEST / longest))
        }
        return open(context, bitmap)
    }

    @Synchronized
    private fun open(context: Context, bitmap: Bitmap): Picture {
        close(context)
        // Under a new name each time, as pictures are remembered by it.
        val file = File(folder(context).apply { mkdirs() }, "${System.nanoTime()}")
        file.outputStream().use {
            bitmap.compress(if (bitmap.hasAlpha()) Bitmap.CompressFormat.PNG else Bitmap.CompressFormat.JPEG, 95, it)
        }
        open = bitmap
        return Picture(Uri.fromFile(file), bitmap.width, bitmap.height)
    }

    private fun folder(context: Context) = File(context.cacheDir, "pictures")

    /** From 0 to 1 both ways. Null where there's nothing to see. */
    fun colorAt(x: Double, y: Double): String? {
        val bitmap = open ?: return null
        val color = bitmap.getPixel((x * bitmap.width).toInt().coerceIn(0, bitmap.width - 1), (y * bitmap.height).toInt().coerceIn(0, bitmap.height - 1))
        return if (Color.alpha(color) < 128) null else hex(color)
    }

    /** Leaves nothing of it behind. */
    @Synchronized
    fun close(context: Context) {
        open = null
        folder(context).deleteRecursively()
    }

    fun hex(color: Int) = "#%06X".format(color and 0xFFFFFF)
}

/** Android's own eyedropper, for anything on the screen. From Android 17. */
internal class EyeDropper : ActivityResultContract<Unit, String?>() {
    override fun createIntent(context: Context, input: Unit) = Intent(Intent.ACTION_OPEN_EYE_DROPPER)

    override fun parseResult(resultCode: Int, intent: Intent?): String? =
        if (resultCode == Activity.RESULT_OK && intent != null && intent.hasExtra(Intent.EXTRA_COLOR)) Pictures.hex(intent.getIntExtra(Intent.EXTRA_COLOR, 0)) else null

    companion object {
        fun isHere(context: Context) =
            Build.VERSION.SDK_INT >= 37 && Intent(Intent.ACTION_OPEN_EYE_DROPPER).resolveActivity(context.packageManager) != null
    }
}
