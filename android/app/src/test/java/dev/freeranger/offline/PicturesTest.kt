package dev.freeranger.offline

import android.app.Activity
import android.app.Application
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.drawable.ColorDrawable
import android.net.Uri
import androidx.core.graphics.createBitmap
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class PicturesTest {
    private val app: Application = RuntimeEnvironment.getApplication()

    private fun install(id: String, color: Int) = shadowOf(app.packageManager).run {
        installPackage(android.content.pm.PackageInfo().apply {
            packageName = id
            applicationInfo = android.content.pm.ApplicationInfo().apply { packageName = id; name = id }
        })
        setApplicationIcon(id, ColorDrawable(color))
    }

    @Test fun readsAnAppsPicture() {
        install("one", 0xFF12AB90.toInt())
        val picture = Pictures.ofApps(app, listOf("one"))!!
        assertEquals("#12AB90", Pictures.colorAt(0.5, 0.5))
        // Also at the very edges, and past them.
        for (at in listOf(0.0, 1.0, -3.0, 4.0)) assertEquals("#12AB90", Pictures.colorAt(at, at))
        val shown = BitmapFactory.decodeFile(picture.uri.path)
        assertEquals(picture.width to picture.height, shown.width to shown.height)
        Pictures.close(app)
        assertNull(Pictures.colorAt(0.5, 0.5))
        assertEquals(false, File(picture.uri.path!!).exists())
    }

    @Test fun putsMoreAppsInRows() {
        val colors = listOf(Color.RED, Color.GREEN, Color.BLUE, Color.WHITE, Color.BLACK)
        colors.forEachIndexed { at, color -> install("app$at", color) }
        // Three to a row, so the sixth place is empty. One that's gone takes no place.
        val picture = Pictures.ofApps(app, listOf("app0", "gone", "app1", "app2", "app3", "app4"))!!
        assertEquals(picture.width * 2, picture.height * 3)
        val found = listOf(1 / 4.0, 3 / 4.0).flatMap { y -> listOf(1 / 6.0, 3 / 6.0, 5 / 6.0).map { x -> Pictures.colorAt(x, y) } }
        assertEquals(listOf("#FF0000", "#00FF00", "#0000FF", "#FFFFFF", "#000000", null), found)
        assertNull(Pictures.colorAt(1 / 3.0, 0.25))
        assertNull(Pictures.ofApps(app, listOf("gone")))
        assertNull(Pictures.ofApps(app, emptyList()))
    }

    @Test fun readsAPhoto() {
        val photo = createBitmap(4000, 100)
        Canvas(photo).apply { drawColor(Color.RED); drawRect(2000f, 0f, 4000f, 100f, Paint().apply { color = 0xFF336699.toInt() }) }
        val file = File(app.cacheDir, "photo.png").apply { outputStream().use { photo.compress(Bitmap.CompressFormat.PNG, 100, it) } }
        val picture = Pictures.ofPhoto(app, Uri.fromFile(file))
        // What's shown is as small as what's read.
        val shown = BitmapFactory.decodeFile(picture.uri.path)
        assertEquals(1600 to 40, shown.width to shown.height)
        assertEquals(1600 to 40, picture.width to picture.height)
        assertEquals("#FF0000", Pictures.colorAt(0.25, 0.5))
        assertEquals("#336699", Pictures.colorAt(0.75, 0.5))
    }

    @Test fun understandsAndroidsEyedropper() {
        val dropper = EyeDropper()
        assertEquals("#00BCFF", dropper.parseResult(Activity.RESULT_OK, Intent().putExtra(Intent.EXTRA_COLOR, 0xFF00BCFF.toInt())))
        assertEquals("#000001", dropper.parseResult(Activity.RESULT_OK, Intent().putExtra(Intent.EXTRA_COLOR, 1)))
        assertNull(dropper.parseResult(Activity.RESULT_CANCELED, null))
        assertNull(dropper.parseResult(Activity.RESULT_OK, Intent()))
        // Not on a phone without it.
        assertEquals(false, EyeDropper.isHere(app))
    }
}
