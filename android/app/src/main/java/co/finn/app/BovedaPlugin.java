package co.finn.app;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Bóveda de Finno: cifra los datos guardados en el celular.
 * La llave (AES-256) se crea la primera vez dentro del Android Keystore y no se puede sacar del celular.
 * Formato: base64( iv de 12 bytes || texto cifrado con etiqueta GCM ).
 * Los mensajes de error nunca incluyen datos del usuario.
 */
@CapacitorPlugin(name = "Boveda")
public class BovedaPlugin extends Plugin {

    private static final String ALIAS = "finno-boveda";
    private static final String TRANSFORMACION = "AES/GCM/NoPadding";
    private static final int IV = 12;

    private static synchronized SecretKey llave() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        KeyStore.Entry e = ks.getEntry(ALIAS, null);
        if (e instanceof KeyStore.SecretKeyEntry) return ((KeyStore.SecretKeyEntry) e).getSecretKey();
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        kg.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setRandomizedEncryptionRequired(true)
                .build());
        return kg.generateKey();
    }

    @PluginMethod
    public void cifrar(PluginCall call) {
        String texto = call.getString("texto");
        if (texto == null) { call.reject("Falta el texto", "BOVEDA"); return; }
        try {
            Cipher c = Cipher.getInstance(TRANSFORMACION);
            c.init(Cipher.ENCRYPT_MODE, llave());
            byte[] iv = c.getIV();
            byte[] cifrado = c.doFinal(texto.getBytes(StandardCharsets.UTF_8));
            byte[] todo = new byte[iv.length + cifrado.length];
            System.arraycopy(iv, 0, todo, 0, iv.length);
            System.arraycopy(cifrado, 0, todo, iv.length, cifrado.length);
            JSObject r = new JSObject();
            r.put("datos", Base64.encodeToString(todo, Base64.NO_WRAP));
            call.resolve(r);
        } catch (Exception e) {
            call.reject("No se pudo cifrar", "BOVEDA");
        }
    }

    @PluginMethod
    public void descifrar(PluginCall call) {
        String datos = call.getString("datos");
        if (datos == null) { call.reject("Faltan los datos", "BOVEDA"); return; }
        try {
            byte[] todo = Base64.decode(datos, Base64.NO_WRAP);
            if (todo.length <= IV) throw new IllegalArgumentException();
            Cipher c = Cipher.getInstance(TRANSFORMACION);
            c.init(Cipher.DECRYPT_MODE, llave(), new GCMParameterSpec(128, todo, 0, IV));
            byte[] plano = c.doFinal(todo, IV, todo.length - IV);
            JSObject r = new JSObject();
            r.put("texto", new String(plano, StandardCharsets.UTF_8));
            call.resolve(r);
        } catch (Exception e) {
            call.reject("No se pudo descifrar", "BOVEDA");
        }
    }
}
