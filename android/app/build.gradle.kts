import groovy.json.JsonSlurper

plugins {
    id("com.android.application")
    id("com.facebook.react")
}

react {
    autolinkLibrariesWithApp()
    // React Native doesn't know its Linux compiler can run on an ARM machine (see scripts/publish.sh).
    if (System.getProperty("os.name") == "Linux" && System.getProperty("os.arch") == "aarch64") {
        hermesCommand = "$rootDir/../node_modules/hermes-compiler/hermesc/linux64-bin/hermesc"
    }
}

android {
    namespace = "dev.freeranger.offline"
    compileSdk = 37
    buildToolsVersion = "37.0.0"
    ndkVersion = "28.2.13676358"

    defaultConfig {
        applicationId = "dev.freeranger.offline"
        minSdk = 31
        targetSdk = 37
        // Raise this for every build that's published, on either channel. It's also the number after "-nightly.".
        versionCode = 17
        versionName = (JsonSlurper().parse(file("../../package.json")) as Map<*, *>)["version"] as String
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_21
        targetCompatibility = JavaVersion.VERSION_21
    }

    testOptions.unitTests {
        isIncludeAndroidResources = true
        all { it.jvmArgs("--add-exports=java.base/jdk.internal.access=ALL-UNNAMED") }
    }
}

kotlin.jvmToolchain(21)

apply(from = "${System.getProperty("user.home")}/dev/app-updates/app.gradle")

dependencies {
    implementation("com.facebook.react:react-android")
    implementation("com.facebook.react:hermes-android")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.17")
}
