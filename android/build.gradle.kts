buildscript {
    // Read by React Native and its libraries.
    extra["buildToolsVersion"] = "37.0.0"
    extra["minSdkVersion"] = 31
    extra["compileSdkVersion"] = 37
    extra["targetSdkVersion"] = 37
    extra["ndkVersion"] = "28.2.13676358"
    extra["kotlinVersion"] = "2.3.21"
    repositories {
        google()
        mavenCentral()
    }
    dependencies {
        classpath("com.android.tools.build:gradle")
        classpath("com.facebook.react:react-native-gradle-plugin")
        classpath("org.jetbrains.kotlin:kotlin-gradle-plugin")
    }
}

apply(plugin = "com.facebook.react.rootproject")
