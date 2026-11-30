package co.finn.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

/**
 * Actualiza Finno igual que Ada: descarga el APK dentro de la app (con progreso),
 * revisa su huella SHA-256 y abre el instalador de Android solo.
 * Si la huella no coincide, no se instala: así nadie puede colar un archivo alterado.
 */
@CapacitorPlugin(name = "Actualizador")
public class ActualizadorPlugin extends Plugin {

    private volatile boolean descargando = false;

    @PluginMethod
    public void puedeInstalar(PluginCall call) {
        JSObject r = new JSObject();
        r.put("permitido", permitido());
        call.resolve(r);
    }

    @PluginMethod
    public void abrirPermiso(PluginCall call) {
        abrirAjustesPermiso();
        call.resolve();
    }

    @PluginMethod
    public void instalar(PluginCall call) {
        final String url = call.getString("url");
        final String sha = call.getString("sha256", "").toLowerCase();
        if (url == null || url.isEmpty()) { call.reject("Falta la dirección del APK", "SIN_URL"); return; }
        if (sha.length() != 64) { call.reject("La versión no trae huella SHA-256; no se instala.", "SIN_SHA"); return; }
        if (!permitido()) {
            abrirAjustesPermiso();
            call.reject("Permite a Finno «instalar apps desconocidas» y vuelve a tocar Actualizar.", "PERMISO");
            return;
        }
        if (descargando) { call.reject("Ya se está descargando la actualización.", "OCUPADO"); return; }
        descargando = true;

        new Thread(() -> {
            HttpURLConnection con = null;
            try {
                File carpeta = new File(getContext().getCacheDir(), "actualizacion");
                if (!carpeta.exists()) carpeta.mkdirs();
                File apk = new File(carpeta, "Finn.apk");
                if (apk.exists()) apk.delete();

                con = (HttpURLConnection) new URL(url).openConnection();
                con.setInstanceFollowRedirects(true);
                con.setConnectTimeout(20000);
                con.setReadTimeout(30000);
                con.setRequestProperty("User-Agent", "Finn-app");
                int codigo = con.getResponseCode();
                if (codigo != 200) throw new Exception("GitHub respondió " + codigo);

                long total = con.getContentLengthLong();
                MessageDigest md = MessageDigest.getInstance("SHA-256");
                long recibido = 0; int ultimo = -1;
                try (InputStream in = con.getInputStream(); FileOutputStream out = new FileOutputStream(apk)) {
                    byte[] buf = new byte[64 * 1024]; int n;
                    while ((n = in.read(buf)) != -1) {
                        out.write(buf, 0, n); md.update(buf, 0, n); recibido += n;
                        int pct = total > 0 ? (int) (recibido * 100 / total) : -1;
                        if (pct != ultimo) {
                            ultimo = pct;
                            JSObject ev = new JSObject();
                            ev.put("porcentaje", pct); ev.put("recibido", recibido); ev.put("total", total);
                            notifyListeners("progreso", ev);
                        }
                    }
                }
                StringBuilder hex = new StringBuilder();
                for (byte b : md.digest()) hex.append(String.format("%02x", b));
                if (!hex.toString().equals(sha)) {
                    apk.delete();
                    throw new IllegalStateException("La descarga llegó dañada. Intenta de nuevo.");
                }

                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(uri, "application/vnd.android.package-archive");
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);

                JSObject r = new JSObject();
                r.put("ok", true);
                call.resolve(r);
            } catch (IllegalStateException e) {
                call.reject(e.getMessage(), "SHA");
            } catch (Exception e) {
                call.reject("No se pudo descargar: " + e.getMessage(), "DESCARGA");
            } finally {
                if (con != null) con.disconnect();
                descargando = false;
            }
        }).start();
    }

    private boolean permitido() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getContext().getPackageManager().canRequestPackageInstalls();
    }

    private void abrirAjustesPermiso() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
    }
}
