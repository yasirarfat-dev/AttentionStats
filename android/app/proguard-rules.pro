# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# Add any project specific keep options here:

# react-native-screens: ScreenContainer.requestLayout() runs from the View constructor, before the
# non-null `layoutCallback` initializer, and relies on an intentional null check. Keeping the field
# stops R8 from assuming its value and removing that guard (a release-only crash when tabs mount).
-keepclassmembers class com.swmansion.rnscreens.ScreenContainer {
    private final android.view.Choreographer$FrameCallback layoutCallback;
}
