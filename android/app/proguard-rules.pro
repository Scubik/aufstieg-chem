# Keep XZ decompressor classes used reflectively if any
-keep class org.tukaani.xz.** { *; }
-dontwarn org.tukaani.xz.**

# Keep WebView JS bridge methods in release builds
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Credential Manager & Google ID
-keep class androidx.credentials.** { *; }
-keep class com.google.android.libraries.identity.googleid.** { *; }
-dontwarn androidx.credentials.**
-dontwarn com.google.android.libraries.identity.googleid.**
