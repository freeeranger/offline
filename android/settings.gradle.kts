pluginManagement { includeBuild("../node_modules/@react-native/gradle-plugin") }
plugins { id("com.facebook.react.settings") }
extensions.configure<com.facebook.react.ReactSettingsExtension> { autolinkLibrariesFromCommand() }

rootProject.name = "offline"
include(":app")
includeBuild("../node_modules/@react-native/gradle-plugin")
// Updates itself from apps.t.freeranger.dev.
apply(from = file("${System.getProperty("user.home")}/dev/app-updates/settings.gradle"))
