package dev.freeranger.offline

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

class OfflinePackage : BaseReactPackage() {
    override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
        if (name == NativeOfflineSpec.NAME) OfflineModule(reactContext) else null

    override fun createViewManagers(reactContext: ReactApplicationContext) = listOf(FlameManager())

    override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
        val name = NativeOfflineSpec.NAME
        mapOf(
            name to ReactModuleInfo(
                name, OfflineModule::class.java.name,
                canOverrideExistingModule = false, needsEagerInit = false, isCxxModule = false, isTurboModule = true,
            ),
        )
    }
}
