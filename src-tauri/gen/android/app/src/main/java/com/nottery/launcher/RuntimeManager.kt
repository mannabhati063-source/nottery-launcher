package com.nottery.launcher

import android.content.Context
import org.apache.commons.compress.archivers.tar.TarArchiveInputStream
import org.apache.commons.compress.compressors.xz.XZCompressorInputStream
import java.io.BufferedInputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.zip.ZipInputStream

object RuntimeManager {
  // Open-source ARM64 Android runtime bundles (Pojav/Angelaura/Zalith compatible)
  private const val JRE8_URL = "https://github.com/PojavLauncherTeam/android-openjdk-build-multiarch/releases/download/jre8-pojav/jre8-arm64-20240219-release.tar.xz"
  private const val JRE21_URL = "https://github.com/PojavLauncherTeam/android-openjdk-build-multiarch/releases/download/jre21-20240529/jre21-arm64-20240529-release.tar.xz"
  private const val LWJGL_BUNDLE_URL = "https://github.com/PojavLauncherTeam/PojavLauncher/releases/download/v3_openjdk/lwjgl3-bundle.zip"

  fun selectJavaVersion(mcVersion: String, override: String): Int {
    if (override == "8" || override == "17" || override == "21") return override.toInt()
    return if (mcVersion.startsWith("1.8") || mcVersion.startsWith("1.12") || mcVersion.startsWith("1.16")) 8 else 21
  }

  fun ensureRuntimes(
    context: Context,
    javaVer: Int,
    onStatus: (String) -> Unit
  ): Pair<File, File> {
    val jreDir = File(context.filesDir, "runtimes/jre$javaVer")
    val javaBin = File(jreDir, "bin/java")
    if (!javaBin.exists()) {
      onStatus("Downloading ARM64 Java $javaVer runtime (first run only)...")
      jreDir.mkdirs()
      val tarFile = File(context.cacheDir, "jre$javaVer.tar.xz")
      downloadFile(if (javaVer == 8) JRE8_URL else JRE21_URL, tarFile)
      onStatus("Extracting Java $javaVer runtime...")
      extractTarXz(tarFile, jreDir)
      tarFile.delete()
      setExecutables(jreDir)
    }

    val nativeDir = File(context.filesDir, "runtimes/lwjgl3")
    val marker = File(nativeDir, ".ready")
    if (!marker.exists()) {
      onStatus("Downloading LWJGL3 & GL4ES/MobileGlues drivers...")
      nativeDir.mkdirs()
      val zipFile = File(context.cacheDir, "lwjgl3-bundle.zip")
      downloadFile(LWJGL_BUNDLE_URL, zipFile)
      extractZip(zipFile, nativeDir)
      zipFile.delete()
      setExecutables(nativeDir)
      marker.writeText("ok")
    }

    return Pair(jreDir, nativeDir)
  }

  private fun downloadFile(urlStr: String, dest: File) {
    var conn = URL(urlStr).openConnection() as HttpURLConnection
    conn.instanceFollowRedirects = true
    conn.connectTimeout = 15000
    conn.readTimeout = 30000
    var status = conn.responseCode
    while (status == HttpURLConnection.HTTP_MOVED_TEMP || status == HttpURLConnection.HTTP_MOVED_PERM || status == 307 || status == 308) {
      val next = conn.getHeaderField("Location")
      conn.disconnect()
      conn = URL(next).openConnection() as HttpURLConnection
      status = conn.responseCode
    }
    if (status !in 200..299) throw RuntimeException("HTTP $status downloading $urlStr")
    conn.inputStream.use { input ->
      FileOutputStream(dest).use { output -> input.copyTo(output) }
    }
    conn.disconnect()
  }

  private fun extractTarXz(archive: File, destDir: File) {
    TarArchiveInputStream(XZCompressorInputStream(BufferedInputStream(archive.inputStream()))).use { tis ->
      var entry = tis.nextEntry
      while (entry != null) {
        val outFile = File(destDir, entry.name)
        if (!outFile.canonicalPath.startsWith(destDir.canonicalPath)) throw SecurityException("Bad tar entry")
        if (entry.isDirectory) {
          outFile.mkdirs()
        } else {
          outFile.parentFile?.mkdirs()
          FileOutputStream(outFile).use { tis.copyTo(it) }
        }
        entry = tis.nextEntry
      }
    }
  }

  private fun extractZip(archive: File, destDir: File) {
    ZipInputStream(BufferedInputStream(archive.inputStream())).use { zis ->
      var entry = zis.nextEntry
      while (entry != null) {
        val outFile = File(destDir, entry.name)
        if (!outFile.canonicalPath.startsWith(destDir.canonicalPath)) throw SecurityException("Bad zip entry")
        if (entry.isDirectory) {
          outFile.mkdirs()
        } else {
          outFile.parentFile?.mkdirs()
          FileOutputStream(outFile).use { zis.copyTo(it) }
        }
        entry = zis.nextEntry
      }
    }
  }

  private fun setExecutables(root: File) {
    root.walkTopDown().forEach { f ->
      if (f.isFile && (f.parentFile?.name == "bin" || f.name.endsWith(".so") || f.name == "jexec" || f.name == "jspawnhelper")) {
        f.setExecutable(true, false)
      }
    }
  }
}
