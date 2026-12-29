package tech.vetorial.vindex;

import android.app.ActivityManager;
import android.app.AppOpsManager;
import android.app.KeyguardManager;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.TrafficStats;
import android.net.wifi.WifiInfo;
import android.net.wifi.WifiManager;
import android.content.Context;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.content.IntentFilter;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Debug;
import android.os.Environment;
import android.os.PowerManager;
import android.os.Process;
import android.os.StatFs;
import android.os.SystemClock;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import androidx.activity.result.ActivityResult;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.util.ArrayList;
import java.util.List;

/** Ponte do Android: recebe {comando, args} da interface e responde com o mesmo JSON do motor em Rust. */
@CapacitorPlugin(name = "Vindex")
public class VindexPlugin extends Plugin {

    @PluginMethod
    public void motor(final PluginCall call) {
        final String comando = call.getString("comando", "");
        final String args = call.getString("args", "{}");
        Runnable trabalho = new Runnable() {
            @Override
            public void run() {
                try {
                    Object r = executar(comando, new JSONObject(args));
                    JSObject saida = new JSObject();
                    saida.put("resultado", String.valueOf(r));
                    call.resolve(saida);
                } catch (Exception e) {
                    call.reject(e.getMessage() == null ? e.toString() : e.getMessage());
                }
            }
        };
        // descompactar e compactar levam minutos: têm fio próprio, para a tela poder perguntar o progresso enquanto isso
        if (comando.equals("arquivo_extrair") || comando.equals("arquivo_compactar") || comando.equals("teste_desempenho")) new Thread(trabalho, "vindex-" + comando).start();
        else getBridge().execute(trabalho);
    }

    /** As pastas que a pessoa pode escolher; a caixinha de escolha é desenhada pelo próprio app. */
    @PluginMethod
    public void pastasParaEscolher(final PluginCall call) {
        if (!temAcessoATudo()) {
            pedirAcessoATudo();
            call.reject("Libere “Acesso a todos os arquivos” para o Vlop Clean nas configurações que abriram e tente de novo.");
            return;
        }
        final String[] nomes = {"Downloads", "Documentos", "Fotos (DCIM)", "Imagens", "Vídeos", "Músicas"};
        final String[] tipos = {Environment.DIRECTORY_DOWNLOADS, Environment.DIRECTORY_DOCUMENTS, Environment.DIRECTORY_DCIM, Environment.DIRECTORY_PICTURES, Environment.DIRECTORY_MOVIES, Environment.DIRECTORY_MUSIC};
        try {
            JSONArray lista = new JSONArray();
            for (int i = 0; i < nomes.length; i++) lista.put(new JSONObject().put("nome", nomes[i]).put("caminho", Environment.getExternalStoragePublicDirectory(tipos[i]).getAbsolutePath()));
            JSObject r = new JSObject();
            r.put("pastas", lista);
            call.resolve(r);
        } catch (Exception e) { call.reject("Não consegui listar as pastas."); }
    }

    // ------------------------------------------------------------ gerenciador principal (a pergunta é desenhada pelo app)
    private android.content.SharedPreferences preferenciaPrincipal() {
        return getContext().getSharedPreferences("vindex_principal", android.content.Context.MODE_PRIVATE);
    }

    @PluginMethod
    public void principalEstado(final PluginCall call) {
        JSObject r = new JSObject();
        r.put("perguntar", !preferenciaPrincipal().getBoolean("perguntou", false));
        call.resolve(r);
    }

    @PluginMethod
    public void principalResponder(final PluginCall call) {
        preferenciaPrincipal().edit().putBoolean("perguntou", true).apply();
        if (Boolean.TRUE.equals(call.getBoolean("usar", false))) {
            try { getContext().startActivity(new android.content.Intent("android.intent.action.VIEW_DOWNLOADS").addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)); }
            catch (Exception e) { call.reject("Não consegui abrir a escolha do Android."); return; }
        }
        call.resolve();
    }

    // ------------------------------------------------------------ barras do sistema acompanham o tema do app
    @PluginMethod
    public void corDasBarras(final PluginCall call) {
        final String cor = call.getString("cor", "");
        if (cor == null || !cor.matches("#[0-9a-fA-F]{6}")) { call.reject("Cor inválida."); return; }
        getContext().getSharedPreferences(MainActivity.PREFERENCIA_VISUAL, android.content.Context.MODE_PRIVATE).edit().putString("fundo", cor).apply();
        final android.app.Activity tela = getActivity();
        if (tela != null) tela.runOnUiThread(new Runnable() {
            @Override
            public void run() { MainActivity.pintarFundo(tela, android.graphics.Color.parseColor(cor)); }
        });
        call.resolve();
    }

    // ------------------------------------------------------------ permissões (tela de boas-vindas do app)
    @PluginMethod
    public void permissoes(final PluginCall call) {
        try {
            JSObject r = new JSObject();
            r.put("lista", new JSONArray()
                    .put(new JSONObject().put("id", "arquivos").put("rotulo", "Acesso a todos os arquivos")
                            .put("motivo", "Para ler, organizar e limpar Downloads, Documentos e Fotos. Sem isto o Vlop Clean não enxerga as suas pastas.")
                            .put("obrigatoria", true).put("concedida", temAcessoATudo()))
                    .put(new JSONObject().put("id", "uso").put("rotulo", "Acesso ao uso de apps")
                            .put("motivo", "Para mostrar quais apps mais usam o aparelho e deixar o Vlop Clean ajudar a otimizar. Só lê o tempo de uso, nunca o conteúdo.")
                            .put("obrigatoria", false).put("concedida", temUso()))
                    .put(new JSONObject().put("id", "instalar").put("rotulo", "Instalar apps da Vetorial Tech")
                            .put("motivo", "Recomendado: deixa o Vlop Clean baixar e atualizar a Mayvis AI, o RoyalHub, o 15 Browser, o Vyntenial, o Vetorial Drive e ele mesmo, só das páginas oficiais e depois de conferir assinatura e SHA-256. Sem isto você aperta vários botões a cada atualização.")
                            .put("obrigatoria", false).put("concedida", podeInstalar())));
            call.resolve(r);
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    /** Abre a tela do Android onde a pessoa libera a permissão (o Android não deixa um app se liberar sozinho). */
    @PluginMethod
    public void pedirPermissao(final PluginCall call) {
        String id = call.getString("id", "");
        if ("arquivos".equals(id)) pedirAcessoATudo();
        else if ("instalar".equals(id)) abrirTela(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName())), new Intent(Settings.ACTION_SECURITY_SETTINGS));
        else if ("uso".equals(id)) abrirTela(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, Uri.parse("package:" + getContext().getPackageName())), new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));
        else { call.reject("Permissão desconhecida."); return; }
        call.resolve();
    }

    /** Pasta pedida por outro app (o RoyalHub abre o Vlop Clean direto na pasta dos jogos). Entrega uma vez. */
    @PluginMethod
    public void pastaPedida(final PluginCall call) {
        String p = MainActivity.pastaPedida;
        MainActivity.pastaPedida = null;
        JSObject saida = new JSObject();
        saida.put("pasta", p);
        call.resolve(saida);
    }

    /** Atalhos para configurações do sistema que o Vlop Clean recomenda (Play Protect, bloqueio de tela, acessibilidade…). */
    @PluginMethod
    public void abrirConfiguracao(final PluginCall call) {
        String id = call.getString("id", "");
        Intent geral = new Intent(Settings.ACTION_SETTINGS);
        if ("playprotect".equals(id)) {
            Intent gp = new Intent();
            gp.setClassName("com.google.android.gms", "com.google.android.gms.security.settings.VerifyAppsSettingsActivity");
            abrirTela(gp, new Intent(Settings.ACTION_SECURITY_SETTINGS), geral);
        } else if ("bloqueio".equals(id)) abrirTela(new Intent(Settings.ACTION_SECURITY_SETTINGS), geral);
        else if ("acessibilidade".equals(id)) abrirTela(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS), geral);
        else if ("desenvolvedor".equals(id)) abrirTela(new Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS), geral);
        else if ("atualizacao".equals(id)) abrirTela(new Intent(Settings.ACTION_DEVICE_INFO_SETTINGS), geral);
        else if ("apps".equals(id)) abrirTela(new Intent(Settings.ACTION_MANAGE_APPLICATIONS_SETTINGS), new Intent(Settings.ACTION_APPLICATION_SETTINGS), geral);
        else if (id.startsWith("app:") && id.substring(4).matches("[A-Za-z0-9._]{1,200}")) abrirTela(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + id.substring(4))), geral);
        else { call.reject("Configuração desconhecida."); return; }
        call.resolve();
    }

    private void abrirTela(Intent... opcoes) {
        for (Intent i : opcoes) {
            try {
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
                return;
            } catch (Exception e) { /* tenta a próxima */ }
        }
    }

    private boolean temUso() {
        try {
            AppOpsManager ao = (AppOpsManager) getContext().getSystemService(Context.APP_OPS_SERVICE);
            int modo = ao.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), getContext().getPackageName());
            return modo == AppOpsManager.MODE_ALLOWED;
        } catch (Exception e) {
            return false;
        }
    }

    // ------------------------------------------------------------ atualização do próprio Vlop Clean
    private static final String ACAO_INSTALAR = "tech.vetorial.vindex.INSTALAR";
    private BroadcastReceiver instalador;

    @Override
    public void load() {
        instalador = new BroadcastReceiver() {
            @Override
            public void onReceive(Context ctx, Intent i) {
                int status = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                    Intent confirmar = (Intent) i.getParcelableExtra(Intent.EXTRA_INTENT);
                    if (confirmar != null) {
                        confirmar.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        try { ctx.startActivity(confirmar); } catch (Exception e) { /* sem tela de confirmação */ }
                    }
                }
            }
        };
        IntentFilter f = new IntentFilter(ACAO_INSTALAR);
        if (Build.VERSION.SDK_INT >= 33) getContext().registerReceiver(instalador, f, Context.RECEIVER_EXPORTED);
        else getContext().registerReceiver(instalador, f);
    }

    private boolean podeInstalar() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getContext().getPackageManager().canRequestPackageInstalls();
    }

    /** Baixa o APK novo (só de endereços do GitHub), confere o SHA-256 e abre a confirmação de instalação do Android. */
    /** Abre um arquivo no app padrão do Android (por FileProvider; programas instaláveis só abrem pelo instalador do sistema). */
    @PluginMethod
    public void abrirArquivo(final PluginCall call) {
        String caminho = call.getString("caminho", "");
        File f = new File(caminho);
        if (!temAcessoATudo()) { pedirAcessoATudo(); call.reject("Libere “Acesso a todos os arquivos” para o Vlop Clean e tente de novo."); return; }
        if (!f.isFile()) { call.reject("O arquivo não existe."); return; }
        String ext = Motor.extensao(f.getName());
        String mime = android.webkit.MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
        try {
            android.net.Uri uri = androidx.core.content.FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, mime == null ? "*/*" : mime);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (android.content.ActivityNotFoundException e) {
            call.reject("Não achei um app para abrir esse tipo de arquivo.");
        } catch (Exception e) {
            call.reject("Não consegui abrir o arquivo: " + e.getMessage());
        }
    }

    /** Abre a folha de compartilhar do Android com um ou vários arquivos que já estão no aparelho (WhatsApp, e-mail, Drive…). */
    @PluginMethod
    public void compartilharArquivos(final PluginCall call) {
        if (!temAcessoATudo()) { pedirAcessoATudo(); call.reject("Libere “Acesso a todos os arquivos” para o Vlop Clean e tente de novo."); return; }
        com.getcapacitor.JSArray lista = call.getArray("caminhos");
        if (lista == null || lista.length() == 0) { call.reject("Escolha o que compartilhar."); return; }
        if (lista.length() > 50) { call.reject("Dá para compartilhar até 50 arquivos de uma vez."); return; }
        try {
            java.util.ArrayList<android.net.Uri> uris = new java.util.ArrayList<>();
            java.util.HashSet<String> tipos = new java.util.HashSet<>();
            String nome = "";
            for (int k = 0; k < lista.length(); k++) {
                File f = new File(lista.getString(k));
                if (!f.isFile()) { call.reject("“" + f.getName() + "” não é um arquivo (pastas não dá para compartilhar; compacte antes)."); return; }
                String m = android.webkit.MimeTypeMap.getSingleton().getMimeTypeFromExtension(Motor.extensao(f.getName()));
                tipos.add(m == null ? "application/octet-stream" : m);
                nome = f.getName();
                uris.add(androidx.core.content.FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f));
            }
            String tipo = tipos.size() == 1 ? tipos.iterator().next() : "*/*";
            Intent i = new Intent(uris.size() == 1 ? Intent.ACTION_SEND : Intent.ACTION_SEND_MULTIPLE);
            i.setType(tipo);
            if (uris.size() == 1) { i.putExtra(Intent.EXTRA_STREAM, uris.get(0)); i.putExtra(Intent.EXTRA_SUBJECT, nome); }
            else i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent escolher = Intent.createChooser(i, uris.size() == 1 ? "Compartilhar " + nome : "Compartilhar " + uris.size() + " arquivos");
            escolher.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(escolher);
            call.resolve();
        } catch (Exception e) {
            call.reject("Não consegui compartilhar: " + (e.getMessage() == null ? "erro desconhecido" : e.getMessage()));
        }
    }

    @PluginMethod
    public void instalarAtualizacao(final PluginCall call) {
        final String url = call.getString("url", "");
        final String sha = call.getString("sha256", "");
        if (!Suite.urlPermitida(getContext().getPackageName(), url)) {
            call.reject("Endereço de atualização não permitido.");
            return;
        }
        if (!Suite.shaValido(sha)) {
            call.reject("Sem o código de conferência (SHA-256) da versão, não atualizo.");
            return;
        }
        if (!podeInstalar()) {
            pedirTela("instalar");
            call.reject("Libere “Instalar apps desconhecidos” para o Vlop Clean na tela que abriu e toque em Atualizar de novo.");
            return;
        }
        getBridge().execute(new Runnable() {
            @Override
            public void run() {
                try {
                    File apk = new File(getContext().getCacheDir(), "vindex-atualizacao.apk");
                    java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                    c.setConnectTimeout(20_000);
                    c.setReadTimeout(60_000);
                    if (c.getResponseCode() != 200) throw new Exception("O download falhou (" + c.getResponseCode() + ").");
                    java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
                    java.io.InputStream in = c.getInputStream();
                    java.io.FileOutputStream out = new java.io.FileOutputStream(apk);
                    try {
                        byte[] b = new byte[64 * 1024];
                        int n;
                        while ((n = in.read(b)) > 0) { out.write(b, 0, n); md.update(b, 0, n); }
                    } finally { out.close(); in.close(); c.disconnect(); }
                    StringBuilder hex = new StringBuilder();
                    for (byte x : md.digest()) hex.append(String.format("%02x", x));
                    if (!sha.equalsIgnoreCase(hex.toString())) { apk.delete(); throw new Exception("O arquivo baixado não confere com o publicado. Nada foi instalado."); }
                    String recusa = Suite.conferir(getContext(), apk, getContext().getPackageName());
                    if (recusa != null) { apk.delete(); throw new Exception(recusa); }

                    // abre a tela de instalação do próprio Android (mais confiável que a sessão do instalador, que às vezes não mostra a confirmação)
                    final android.net.Uri uri = androidx.core.content.FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
                    final Intent it = new Intent(Intent.ACTION_VIEW);
                    it.setDataAndType(uri, "application/vnd.android.package-archive");
                    it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    getActivity().runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            try { getContext().startActivity(it); call.resolve(); }
                            catch (Exception e) { call.reject("Não consegui abrir a instalação: " + e.getMessage()); }
                        }
                    });
                    return;

                } catch (Exception e) {
                    call.reject(e.getMessage() == null ? e.toString() : e.getMessage());
                }
            }
        });
    }

    // ---- Atualização em duas etapas (igual à Mayvis AI): baixar com barra de andamento e instalar quando a pessoa tocar.
    private volatile String atuEstado = "parada";
    private volatile long atuFeitos = 0, atuTotal = 0;
    private volatile String atuErro = "";
    private File atuArquivo = null;
    private volatile String atuSha = "";

    @PluginMethod
    public void baixarAtualizacao(final PluginCall call) {
        final String url = call.getString("url", "");
        final String sha = call.getString("sha256", "");
        final long tamanho = call.getLong("tamanho", 0L);
        if (!Suite.urlPermitida(getContext().getPackageName(), url)) {
            call.reject("Endereço de atualização não permitido.");
            return;
        }
        if (!Suite.shaValido(sha)) {
            call.reject("Sem o código de conferência (SHA-256) da versão, não baixo a atualização.");
            return;
        }
        if (!podeInstalar()) {
            pedirTela("instalar");
            call.reject("Libere “Instalar apps desconhecidos” para o Vlop Clean na tela que abriu e toque em Baixar de novo.");
            return;
        }
        if ("baixando".equals(atuEstado)) { call.resolve(); return; }
        atuEstado = "baixando"; atuFeitos = 0; atuTotal = tamanho; atuErro = ""; atuArquivo = null;
        call.resolve();
        getBridge().execute(new Runnable() {
            @Override
            public void run() {
                try {
                    File apk = new File(getContext().getCacheDir(), "vindex-atualizacao.apk");
                    java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                    c.setConnectTimeout(20_000);
                    c.setReadTimeout(60_000);
                    if (c.getResponseCode() != 200) throw new Exception("O download falhou (" + c.getResponseCode() + ").");
                    if (c.getContentLengthLong() > 0) atuTotal = c.getContentLengthLong();
                    java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
                    java.io.InputStream in = c.getInputStream();
                    java.io.FileOutputStream out = new java.io.FileOutputStream(apk);
                    try {
                        byte[] b = new byte[64 * 1024];
                        int n;
                        while ((n = in.read(b)) > 0) { out.write(b, 0, n); md.update(b, 0, n); atuFeitos += n; }
                    } finally { out.close(); in.close(); c.disconnect(); }
                    StringBuilder hex = new StringBuilder();
                    for (byte x : md.digest()) hex.append(String.format("%02x", x));
                    if (!sha.equalsIgnoreCase(hex.toString())) { apk.delete(); throw new Exception("O arquivo baixado não confere com o publicado. Nada foi instalado."); }
                    String recusa = Suite.conferir(getContext(), apk, getContext().getPackageName());
                    if (recusa != null) { apk.delete(); throw new Exception(recusa); }
                    atuSha = sha;
                    atuArquivo = apk;
                    atuEstado = "pronta";
                } catch (Exception e) {
                    atuErro = e.getMessage() == null ? "Não consegui baixar a atualização." : e.getMessage();
                    atuEstado = "erro";
                }
            }
        });
    }

    @PluginMethod
    public void progressoAtualizacao(PluginCall call) {
        JSObject o = new JSObject();
        o.put("estado", atuEstado);
        o.put("feitos", atuFeitos);
        o.put("total", atuTotal);
        o.put("erro", atuErro);
        call.resolve(o);
    }

    @PluginMethod
    public void instalarBaixada(final PluginCall call) {
        final File apk = atuArquivo;
        if (apk == null || !apk.isFile()) { call.reject("Ainda não há atualização baixada."); return; }
        try {
            // reconfere na hora de instalar: o arquivo pode ter sido trocado depois do download
            if (!Suite.shaValido(atuSha) || !atuSha.equalsIgnoreCase(Suite.sha256(apk))) {
                apk.delete(); atuArquivo = null;
                call.reject("O arquivo baixado não confere com o publicado. Baixe de novo.");
                return;
            }
            String recusa = Suite.conferir(getContext(), apk, getContext().getPackageName());
            if (recusa != null) { apk.delete(); atuArquivo = null; call.reject(recusa); return; }
            final android.net.Uri uri = androidx.core.content.FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
            final Intent it = new Intent(Intent.ACTION_VIEW);
            it.setDataAndType(uri, "application/vnd.android.package-archive");
            it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try { getContext().startActivity(it); call.resolve(); }
                    catch (Exception e) { call.reject("Não consegui abrir a instalação: " + e.getMessage()); }
                }
            });
        } catch (Exception e) {
            call.reject("Não consegui abrir a instalação: " + e.getMessage());
        }
    }

    // ------------------------------------------------------------ apps da suíte Vetorial Tech
    @PluginMethod
    public void appsDaSuite(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        JSONArray lista = new JSONArray();
        try {
            for (String[] a : Suite.APPS) {
                JSONObject o = new JSONObject().put("pacote", a[0]).put("nome", a[1]).put("repo", Suite.DONO + "/" + a[2]);
                try {
                    PackageInfo pi = pm.getPackageInfo(a[0], 0);
                    String por = null;
                    try { por = pm.getInstallerPackageName(a[0]); } catch (Exception e) { /* sem leitura */ }
                    o.put("instalado", true).put("versao", pi.versionName == null ? "" : pi.versionName).put("atualizadoEm", pi.lastUpdateTime).put("instaladoPeloVindex", getContext().getPackageName().equals(por));
                } catch (PackageManager.NameNotFoundException e) {
                    o.put("instalado", false).put("versao", "").put("instaladoPeloVindex", false);
                }
                lista.put(o);
            }
            JSObject r = new JSObject();
            r.put("apps", lista);
            call.resolve(r);
        } catch (JSONException e) {
            call.reject("Não consegui listar os apps da suíte.");
        }
    }

    /** Baixa o APK do app da suíte (só do GitHub do Toni), confere pacote, assinatura e SHA-256, e instala. */
    @PluginMethod
    public void instalarDaSuite(final PluginCall call) {
        final String pacote = call.getString("pacote", "");
        final String url = call.getString("url", "");
        final String sha = call.getString("sha256", "");
        if (!Suite.urlPermitida(pacote, url)) { call.reject("Esse endereço não é uma versão oficial da Vetorial Tech. Nada foi baixado."); return; }
        if (!Suite.shaValido(sha)) { call.reject("A versão não traz o código de conferência (SHA-256). Por segurança, nada foi instalado."); return; }
        if (!podeInstalar()) {
            pedirTela("instalar");
            call.reject("Libere “Instalar apps desconhecidos” para o Vlop Clean na tela que abriu e toque de novo.");
            return;
        }
        getBridge().execute(new Runnable() {
            @Override
            public void run() {
                File apk = new File(getContext().getCacheDir(), "suite-" + pacote + ".apk");
                try {
                    java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                    c.setConnectTimeout(20_000);
                    c.setReadTimeout(60_000);
                    if (c.getResponseCode() != 200) throw new Exception("O download falhou (" + c.getResponseCode() + ").");
                    java.io.InputStream in = c.getInputStream();
                    java.io.FileOutputStream out = new java.io.FileOutputStream(apk);
                    try {
                        byte[] b = new byte[64 * 1024];
                        int n;
                        while ((n = in.read(b)) > 0) out.write(b, 0, n);
                    } finally { out.close(); in.close(); c.disconnect(); }
                    if (!sha.equalsIgnoreCase(Suite.sha256(apk))) throw new Exception("O arquivo baixado não confere com o publicado. Nada foi instalado.");
                    String recusa = Suite.conferir(getContext(), apk, pacote);
                    if (recusa != null) throw new Exception(recusa);
                    try {
                        Suite.instalar(getContext(), apk, pacote, ACAO_INSTALAR);
                        call.resolve();
                    } catch (Exception sessao) {
                        // plano B: tela de instalação do próprio Android
                        android.net.Uri uri = androidx.core.content.FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
                        final Intent it = new Intent(Intent.ACTION_VIEW);
                        it.setDataAndType(uri, "application/vnd.android.package-archive");
                        it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                        getContext().startActivity(it);
                        call.resolve();
                    }
                } catch (Exception e) {
                    apk.delete();
                    call.reject(e.getMessage() == null ? e.toString() : e.getMessage());
                }
            }
        });
    }

    private void pedirTela(String id) {
        if ("instalar".equals(id)) abrirTela(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName())), new Intent(Settings.ACTION_SECURITY_SETTINGS));
    }

    // ------------------------------------------------------------ permissão de arquivos
    private boolean temAcessoATudo() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.R || Environment.isExternalStorageManager();
    }

    private void pedirAcessoATudo() {
        try {
            Intent i = new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        } catch (Exception e) {
            Intent i = new Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        }
    }

    // ------------------------------------------------------------ comandos
    private List<File> raizes(JSONObject a) throws JSONException {
        JSONArray r = a.optJSONArray("raizes");
        if (r == null || r.length() == 0) throw new JSONException("Escolha pelo menos uma pasta.");
        if (!temAcessoATudo()) {
            pedirAcessoATudo();
            throw new JSONException("Libere “Acesso a todos os arquivos” para o Vlop Clean e tente de novo.");
        }
        List<File> v = new ArrayList<>();
        for (int i = 0; i < r.length(); i++) {
            File f = new File(r.getString(i));
            if (!f.isDirectory()) throw new JSONException("A pasta não existe: " + f.getPath());
            if (f.getParentFile() == null) throw new JSONException("Escolha uma pasta, não a raiz do armazenamento: " + f.getPath());
            v.add(f);
        }
        return v;
    }

    private void semAcesso() throws JSONException {
        if (!temAcessoATudo()) {
            pedirAcessoATudo();
            throw new JSONException("Libere “Acesso a todos os arquivos” para o Vlop Clean e tente de novo.");
        }
    }

    private Object executar(String comando, JSONObject a) throws Exception {
        long agora = System.currentTimeMillis();
        int prof = a.optInt("profundidade", 6);
        switch (comando) {
            case "diagnostico":
                return diagnostico();
            case "otimizar_tudo":
                return otimizarTudo(a.optBoolean("simulacao", false));
            case "alvos_limpeza": {
                JSONArray lista = new JSONArray();
                for (String[] t : alvosDeLimpeza()) lista.put(new JSONObject().put("id", t[0]).put("rotulo", t[1]).put("pasta", t[2]));
                return lista;
            }
            case "planejar_limpeza":
            case "executar_limpeza": {
                boolean exec = "executar_limpeza".equals(comando);
                boolean sim = !exec || a.optBoolean("simulacao", false);
                JSONArray ids = a.optJSONArray("alvos");
                long apagados = 0, total = 0;
                JSONArray porAlvo = new JSONArray(), falhas = new JSONArray(), itens = new JSONArray();
                for (String[] t : alvosDeLimpeza()) {
                    if (ids != null && ids.length() > 0 && !contemId(ids, t[0])) continue;
                    List<File> pastas = new ArrayList<>();
                    pastas.add(new File(t[2]));
                    JSONObject r = Motor.limparPastas(pastas, 1, agora, sim);
                    apagados += r.getLong("apagados");
                    total += r.getLong("liberado_bytes");
                    porAlvo.put(new JSONArray().put(t[0]).put(r.getLong("liberado_bytes")));
                    JSONArray f = r.getJSONArray("falhas");
                    for (int i = 0; i < f.length(); i++) falhas.put(f.getString(i));
                    JSONArray it = r.optJSONArray("itens");
                    if (it != null) for (int i = 0; i < it.length(); i++) itens.put(it.getJSONObject(i).put("alvo", t[0]));
                }
                if (!exec) return new JSONObject().put("total_bytes", total).put("arquivos", apagados).put("por_alvo", porAlvo).put("itens", itens);
                return new JSONObject().put("apagados", apagados).put("liberado_bytes", total).put("falhas", falhas).put("simulacao", sim);
            }
            case "otimizar_memoria":
                return liberarMemoria();
            case "aparelho":
                return dadosDoAparelho();
            case "teste_desempenho":
                return testarDesempenho(a.optString("tipo", ""));
            case "painel_estado":
                return new JSONObject().put("ligado", SobreposicaoService.ativo).put("permissao", SobreposicaoService.podeDesenhar(getContext()));
            case "painel_alternar": {
                Context c = getContext();
                if (SobreposicaoService.ativo) { SobreposicaoService.desligar(c); return new JSONObject().put("ligado", false).put("permissao", true); }
                if (!SobreposicaoService.podeDesenhar(c)) {
                    Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + c.getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    c.startActivity(i);
                    return new JSONObject().put("ligado", false).put("permissao", false);
                }
                SobreposicaoService.ligar(c);
                return new JSONObject().put("ligado", true).put("permissao", true);
            }
            case "widgets_fixar":
                return new JSONObject().put("mensagem", WidgetsVindex.fixar(getContext(), a.optString("tipo", "")));
            case "estado_protecao":
                return estadoProtecao();
            case "verificar_apps":
                return verificarApps();
            case "apps_instalados":
                return appsInstalados();
            case "programas_listar":
                return new JSONObject().put("apps", programasDoAparelho());
            case "verificar_apks":
                return verificarApks(raizes(a));
            case "verificar_arquivos":
                return Motor.verificar(Motor.varrer(raizes(a), 4));
            case "varrer":
                return Motor.resumo(Motor.varrer(raizes(a), prof));
            case "duplicados":
                return Motor.duplicados(Motor.varrer(raizes(a), prof), a.optLong("min_bytes", 1024));
            case "gigantes":
                return Motor.gigantes(Motor.varrer(raizes(a), prof), a.optLong("min_bytes", 200L * 1024 * 1024), a.optLong("parado_dias", 90), agora / 1000);
            case "organizar_categorias": {
                List<File> r = raizes(a);
                return Motor.aplicar(Motor.planoPorCategoria(Motor.varrer(r, 1), r.get(0)), a.optBoolean("simulacao", true));
            }
            case "aplicar_regras": {
                List<File> r = raizes(a);
                JSONArray regras = a.optJSONArray("regras") == null ? new JSONArray() : a.getJSONArray("regras");
                String erros = Motor.validar(regras);
                if (!erros.isEmpty()) throw new JSONException(erros);
                JSONArray movs = Motor.avaliar(regras, Motor.varrer(r, a.optInt("profundidade", 3)), r.get(0), agora / 1000);
                return Motor.aplicar(movs, a.optBoolean("simulacao", true));
            }
            case "duplicados_para_quarentena": {
                File manter = new File(a.getString("manter"));
                JSONArray grupos = Motor.duplicados(Motor.varrer(raizes(a), prof), 1);
                for (int i = 0; i < grupos.length(); i++) {
                    JSONArray c = grupos.getJSONObject(i).getJSONArray("caminhos");
                    for (int j = 0; j < c.length(); j++) {
                        if (new File(c.getString(j)).equals(manter)) return Motor.aplicar(Motor.quarentenaDeDuplicados(c, manter), a.optBoolean("simulacao", false));
                    }
                }
                throw new JSONException("Esse arquivo não tem mais cópias.");
            }
            case "explorar_armazenamentos": {
                semAcesso();
                JSONArray v = new JSONArray();
                File interno = android.os.Environment.getExternalStorageDirectory();
                v.put(new JSONObject().put("rotulo", "Memória interna").put("caminho", interno.getPath()).put("total", interno.getTotalSpace()).put("livre", interno.getFreeSpace()));
                File[] fora = getContext().getExternalFilesDirs(null);
                for (File f : fora == null ? new File[0] : fora) {
                    if (f == null) continue;
                    String c = f.getPath();
                    int k = c.indexOf("/Android/data");
                    if (k <= 0) continue;
                    File raiz = new File(c.substring(0, k));
                    if (raiz.equals(interno) || !raiz.isDirectory()) continue;
                    v.put(new JSONObject().put("rotulo", "Cartão SD").put("caminho", raiz.getPath()).put("total", raiz.getTotalSpace()).put("livre", raiz.getFreeSpace()));
                }
                return v;
            }
            case "arquivo_listar":
                semAcesso();
                return Compactador.listar(new File(a.getString("origem")), a.optString("senha", ""));
            case "arquivo_extrair":
                semAcesso();
            {
                java.util.Set<String> so = null;
                org.json.JSONArray sel = a.optJSONArray("selecionados");
                if (sel != null) { so = new java.util.HashSet<String>(); for (int i = 0; i < sel.length(); i++) so.add(sel.getString(i).replace('\\', '/')); }
                return Compactador.extrair(new File(a.getString("origem")), new File(a.getString("destino")), a.optString("senha", ""), so);
            }
            case "arquivo_progresso":
                return Compactador.progresso();
            case "arquivo_cancelar":
                Compactador.cancelar = true;
                return new JSONObject().put("ok", true);
            case "arquivo_compactar": {
                semAcesso();
                JSONArray o = a.getJSONArray("origens");
                java.util.List<File> fs = new java.util.ArrayList<File>();
                for (int i = 0; i < o.length(); i++) fs.add(new File(o.getString(i)));
                return Compactador.compactar(fs, new File(a.getString("destino")), a.optString("formato", "zip"), a.optString("senha", ""));
            }
            case "explorar_listar":
                semAcesso();
                return Motor.explorarListar(new File(a.getString("caminho")), a.optBoolean("ocultos", false), 5000);
            case "explorar_recentes":
                return Motor.explorarRecentes(raizes(a), a.optInt("limite", 60));
            case "explorar_colecao":
                return Motor.explorarColecao(raizes(a), a.optString("categoria", "outros"), a.optInt("limite", 200));
            case "explorar_buscar":
                semAcesso();
                return Motor.explorarBuscar(new File(a.getString("caminho")), a.optString("texto", ""), 200);
            case "explorar_nova_pasta":
                semAcesso();
                return Motor.explorarNovaPasta(new File(a.getString("caminho")), a.optString("nome", ""));
            case "explorar_renomear":
                semAcesso();
                return Motor.explorarRenomear(new File(a.getString("caminho")), a.optString("nome", ""));
            case "explorar_lixeira":
                semAcesso();
                return Motor.explorarLixeira(a.optJSONArray("caminhos") == null ? new JSONArray() : a.getJSONArray("caminhos"));
            case "explorar_apagar":
                semAcesso();
                return Motor.explorarApagar(a.optJSONArray("caminhos") == null ? new JSONArray() : a.getJSONArray("caminhos"));
            case "explorar_quarentenas":
                semAcesso();
                return Motor.explorarQuarentenas(raizes(a));
            case "desfazer":
                return Motor.desfazer(a.optJSONArray("movidos") == null ? new JSONArray() : a.getJSONArray("movidos"));
            default:
                throw new JSONException("Comando desconhecido: " + comando);
        }
    }

    // ------------------------------------------------------------ hardware
    private double percentualDoSistema() {
        // Android 8+ bloqueia /proc/stat para apps comuns; sem leitura, mede só o próprio Vlop Clean.
        try {
            long[] a = lerStat();
            Thread.sleep(300);
            long[] b = lerStat();
            long total = b[0] - a[0];
            return total <= 0 ? 0 : 100.0 * (total - (b[1] - a[1])) / total;
        } catch (Exception e) {
            try {
                long t0 = Process.getElapsedCpuTime();
                long w0 = SystemClock.elapsedRealtime();
                Thread.sleep(300);
                long dt = SystemClock.elapsedRealtime() - w0;
                int nucleos = Math.max(1, Runtime.getRuntime().availableProcessors());
                return dt <= 0 ? 0 : Math.min(100.0, 100.0 * (Process.getElapsedCpuTime() - t0) / (dt * nucleos));
            } catch (InterruptedException ie) {
                return 0;
            }
        }
    }

    private long[] lerStat() throws Exception {
        java.io.BufferedReader r = new java.io.BufferedReader(new java.io.FileReader("/proc/stat"));
        try {
            String[] p = r.readLine().trim().split("\\s+");
            long total = 0;
            for (int i = 1; i < p.length; i++) total += Long.parseLong(p[i]);
            long ocioso = Long.parseLong(p[4]) + (p.length > 5 ? Long.parseLong(p[5]) : 0);
            return new long[]{total, ocioso};
        } finally {
            r.close();
        }
    }

    /** Chipset do aparelho: fabricante e modelo do SoC (Android 12+) e, núcleo a núcleo, a frequência de agora e a máxima. */
    private JSONObject chipset() {
        try {
            String fab = "", modelo = "";
            if (Build.VERSION.SDK_INT >= 31) {
                fab = Build.SOC_MANUFACTURER == null ? "" : Build.SOC_MANUFACTURER;
                modelo = Build.SOC_MODEL == null ? "" : Build.SOC_MODEL;
            }
            JSONArray nucleos = new JSONArray();
            int total = Math.min(32, Runtime.getRuntime().availableProcessors());
            for (int i = 0; i < total; i++) {
                File d = new File("/sys/devices/system/cpu/cpu" + i + "/cpufreq");
                long atual = lerLong(new File(d, "scaling_cur_freq"));
                long max = lerLong(new File(d, "cpuinfo_max_freq"));
                if (max <= 0) max = lerLong(new File(d, "scaling_max_freq"));
                if (max <= 0) continue; // sem frequência legível neste núcleo
                nucleos.put(new JSONObject().put("n", i).put("atual_mhz", atual <= 0 ? 0 : atual / 1000).put("max_mhz", max / 1000));
            }
            return new JSONObject().put("fabricante", fab).put("modelo", modelo).put("hardware", Build.HARDWARE == null ? "" : Build.HARDWARE)
                    .put("placa", Build.BOARD == null ? "" : Build.BOARD).put("nucleos", nucleos);
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    /** Carga estimada pela frequência dos núcleos: quando o Android esconde /proc/stat, é o que dá para ler. -1 se nada legível. */
    private double cpuPelaFrequencia() {
        try {
            double soma = 0;
            int n = 0;
            for (int i = 0; i < 32; i++) {
                File d = new File("/sys/devices/system/cpu/cpu" + i + "/cpufreq");
                if (!d.isDirectory()) { if (i > 0 && n > 0) break; else continue; }
                long atual = lerLong(new File(d, "scaling_cur_freq"));
                long max = lerLong(new File(d, "cpuinfo_max_freq"));
                long min = lerLong(new File(d, "cpuinfo_min_freq"));
                if (atual <= 0 || max <= min) continue;
                soma += Math.max(0, Math.min(1, (double) (atual - min) / (max - min)));
                n++;
            }
            return n == 0 ? -1 : 100.0 * soma / n;
        } catch (Exception e) {
            return -1;
        }
    }

    private static long lerLong(File f) {
        try {
            java.io.BufferedReader r = new java.io.BufferedReader(new java.io.FileReader(f));
            try { return Long.parseLong(r.readLine().trim()); } finally { r.close(); }
        } catch (Exception e) {
            return -1;
        }
    }

    private boolean statLegivel() {
        try { lerStat(); return true; } catch (Exception e) { return false; }
    }

    private void sensoresTermicos(JSONArray sensores) throws JSONException {
        File[] zonas = new File("/sys/class/thermal").listFiles();
        if (zonas == null) return;
        int n = 0;
        for (File z : zonas) {
            if (n >= 20 || !z.getName().startsWith("thermal_zone")) continue;
            long t = lerLong(new File(z, "temp"));
            if (t <= 0) continue;
            double c = t > 1000 ? t / 1000.0 : t;
            if (c < 10 || c > 120) continue;
            String tipo = "";
            try {
                java.io.BufferedReader r = new java.io.BufferedReader(new java.io.FileReader(new File(z, "type")));
                try { tipo = r.readLine().trim(); } finally { r.close(); }
            } catch (Exception e) { tipo = z.getName(); }
            sensores.put(new JSONObject().put("nome", tipo).put("celsius", c));
            n++;
        }
    }

    private JSONObject rede() throws JSONException {
        Context c = getContext();
        String tipo = "Sem conexão";
        boolean vpn = false, internet = false;
        long mbps = -1;
        int sinal = -1;
        try {
            ConnectivityManager cm = (ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
            Network n = cm.getActiveNetwork();
            NetworkCapabilities nc = n == null ? null : cm.getNetworkCapabilities(n);
            if (nc != null) {
                vpn = nc.hasTransport(NetworkCapabilities.TRANSPORT_VPN);
                internet = nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
                if (nc.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) tipo = "Wi-Fi";
                else if (nc.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)) tipo = "Dados móveis";
                else if (nc.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) tipo = "Cabo";
                else tipo = vpn ? "VPN" : "Conectado";
                long kbps = nc.getLinkDownstreamBandwidthKbps();
                if (kbps > 0) mbps = kbps / 1000;
            }
        } catch (Exception e) { /* sem permissão de rede: segue só com o tráfego */ }
        if ("Wi-Fi".equals(tipo)) {
            try {
                WifiManager wm = (WifiManager) c.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                WifiInfo wi = wm.getConnectionInfo();
                if (wi != null) {
                    if (wi.getLinkSpeed() > 0) mbps = wi.getLinkSpeed();
                    int rssi = wi.getRssi();
                    if (rssi > -127 && rssi < 0) sinal = (int) Math.max(0, Math.min(100, (rssi + 100) * 100 / 55.0));
                }
            } catch (Exception e) { /* ok */ }
        }
        long rx = TrafficStats.getTotalRxBytes(), tx = TrafficStats.getTotalTxBytes();
        return new JSONObject().put("recebido", Math.max(0, rx)).put("enviado", Math.max(0, tx)).put("interfaces", "Sem conexão".equals(tipo) ? 0 : 1)
                .put("tipo", tipo).put("internet", internet).put("vpn", vpn).put("velocidade_mbps", mbps).put("sinal", sinal);
    }

    private JSONArray cacheApps = null;
    private long cacheAppsEm = 0;

    /** Apps que mais ficaram abertos nas últimas 24 h (precisa do acesso ao uso). */
    private JSONArray appsMaisUsados() {
        JSONArray saida = new JSONArray();
        if (!temUso()) return saida;
        long agora = System.currentTimeMillis();
        if (cacheApps != null && agora - cacheAppsEm < 60_000) return cacheApps;
        try {
            UsageStatsManager u = (UsageStatsManager) getContext().getSystemService(Context.USAGE_STATS_SERVICE);
            List<UsageStats> lista = u.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, agora - 24L * 3_600_000L, agora);
            java.util.Map<String, Long> soma = new java.util.HashMap<>();
            if (lista != null) {
                for (UsageStats us : lista) {
                    long t = us.getTotalTimeInForeground();
                    if (t <= 0 || us.getPackageName().equals(getContext().getPackageName())) continue;
                    Long antes = soma.get(us.getPackageName());
                    soma.put(us.getPackageName(), (antes == null ? 0 : antes) + t);
                }
            }
            List<java.util.Map.Entry<String, Long>> ordem = new ArrayList<>(soma.entrySet());
            java.util.Collections.sort(ordem, (x, y) -> Long.compare(y.getValue(), x.getValue()));
            PackageManager pm = getContext().getPackageManager();
            for (int i = 0; i < Math.min(8, ordem.size()); i++) {
                String pacote = ordem.get(i).getKey();
                String nome = pacote;
                try { nome = String.valueOf(pm.getApplicationLabel(pm.getApplicationInfo(pacote, 0))); } catch (Exception e) { /* mantém o pacote */ }
                saida.put(new JSONObject().put("pid", 0).put("nome", nome).put("cpu", 0).put("memoria", 0).put("tempo_uso_s", ordem.get(i).getValue() / 1000));
            }
        } catch (Exception e) { /* sem leitura */ }
        cacheApps = saida;
        cacheAppsEm = agora;
        return saida;
    }

    private JSONObject diagnostico() throws JSONException {
        Context c = getContext();
        ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
        ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
        am.getMemoryInfo(mi);
        // /proc/meminfo é a leitura certa: MemAvailable conta o que o Android devolve na hora (cache), e o Swap é a "RAM virtual"
        // dos celulares que anunciam, por exemplo, 8 GB + 8 GB de RAM Plus.
        long[] mem = meminfo();
        long totalRam = mem[0] > 0 ? mem[0] : mi.totalMem;
        long disponivel = mem[1] >= 0 ? mem[1] : mi.availMem;
        long usada = Math.max(0, totalRam - disponivel);
        long swapTotal = Math.max(0, mem[2]);
        long swapUsado = mem[2] > 0 && mem[3] >= 0 ? Math.max(0, mem[2] - mem[3]) : 0;

        Intent bat = c.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        JSONObject bateria = null;
        Double temp = null;
        if (bat != null) {
            int nivel = bat.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
            int escala = bat.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
            int status = bat.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
            int saude = bat.getIntExtra(BatteryManager.EXTRA_HEALTH, BatteryManager.BATTERY_HEALTH_UNKNOWN);
            int t = bat.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, Integer.MIN_VALUE);
            if (t != Integer.MIN_VALUE) temp = t / 10.0;
            String estado = status == BatteryManager.BATTERY_STATUS_CHARGING ? "carregando" : status == BatteryManager.BATTERY_STATUS_FULL ? "cheia" : "descarregando";
            bateria = new JSONObject().put("nivel", escala > 0 ? 100.0 * nivel / escala : 0).put("estado", estado).put("saude", saude == BatteryManager.BATTERY_HEALTH_GOOD ? 100 : 50);
        }

        File dados = Environment.getDataDirectory();
        StatFs fs = new StatFs(dados.getPath());
        long total = fs.getTotalBytes();
        long livre = fs.getAvailableBytes();
        double pu = total == 0 ? 0 : 100.0 * (total - livre) / total;
        JSONObject disco = new JSONObject().put("nome", "Interno").put("ponto", "/").put("tipo", "flash").put("sistema", "f2fs/ext4").put("total", total).put("livre", livre)
                .put("percentual_usado", pu).put("saude", pu >= 95 ? "critica" : pu >= 85 ? "atencao" : "boa");

        Debug.MemoryInfo[] pss = am.getProcessMemoryInfo(new int[]{Process.myPid()});
        JSONArray processos = appsMaisUsados();
        if (processos.length() == 0) processos.put(new JSONObject().put("pid", Process.myPid()).put("nome", "Vlop Clean").put("cpu", 0).put("memoria", pss.length > 0 ? pss[0].getTotalPss() * 1024L : 0L));

        JSONArray sensores = new JSONArray();
        sensoresTermicos(sensores);
        if (temp != null) sensores.put(new JSONObject().put("nome", "Bateria").put("celsius", temp));
        double maxTemp = temp == null ? -1 : temp;
        for (int k = 0; k < sensores.length(); k++) maxTemp = Math.max(maxTemp, sensores.getJSONObject(k).getDouble("celsius"));

        boolean cpuReal = statLegivel();
        double cpu = cpuReal ? percentualDoSistema() : cpuPelaFrequencia();
        boolean estimado = !cpuReal && cpu >= 0;
        if (cpu < 0) cpu = percentualDoSistema();
        return new JSONObject()
                .put("sistema", "Android " + Build.VERSION.RELEASE).put("maquina", Build.MANUFACTURER + " " + Build.MODEL)
                .put("ligado_ha_s", SystemClock.elapsedRealtime() / 1000).put("cpu_nome", Build.HARDWARE).put("chipset", chipset()).put("cpu_nucleos", Runtime.getRuntime().availableProcessors())
                .put("cpu_uso", cpu).put("cpu_estimado", estimado)
                .put("memoria", new JSONObject().put("total", totalRam).put("usada", usada).put("disponivel", disponivel).put("percentual", totalRam == 0 ? 0 : 100.0 * usada / totalRam))
                .put("swap_total", swapTotal).put("swap_usado", swapUsado)
                .put("temperatura_max", maxTemp < 0 ? JSONObject.NULL : maxTemp).put("sensores", sensores)
                .put("termico", estadoTermico())
                .put("bateria", bateria == null ? JSONObject.NULL : bateria)
                .put("discos", new JSONArray().put(disco))
                .put("processos", processos)
                .put("rede", rede());
    }

    /**
     * O estado térmico que o próprio Android calcula para este modelo (Android 10+): 0 normal, 1 leve, 2 moderado,
     * 3 severo, 4 crítico, 5 emergência, 6 desligando. "folga" (Android 11+) chega a 1.0 quando o sistema começa a
     * segurar o desempenho. É a régua certa para cada celular, porque a fabricante calibra os limites do aparelho.
     */
    private Object estadoTermico() {
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return JSONObject.NULL;
            PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
            if (pm == null) return JSONObject.NULL;
            JSONObject o = new JSONObject().put("estado", pm.getCurrentThermalStatus());
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                float folga = pm.getThermalHeadroom(10);
                if (!Float.isNaN(folga) && !Float.isInfinite(folga)) o.put("folga", (double) folga);
            }
            return o;
        } catch (Exception e) {
            return JSONObject.NULL;
        }
    }

    private List<String[]> alvosDeLimpeza() {
        Context c = getContext();
        List<String[]> v = new ArrayList<>();
        v.add(new String[]{"cache_app", "Cache do próprio Vlop Clean", c.getCacheDir().getPath()});
        File ext = c.getExternalCacheDir();
        if (ext != null) v.add(new String[]{"cache_ext", "Cache externo do Vlop Clean", ext.getPath()});
        if (temAcessoATudo()) {
            File dcim = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DCIM), ".thumbnails");
            if (dcim.isDirectory()) v.add(new String[]{"miniaturas_dcim", "Miniaturas antigas da galeria (Câmera)", dcim.getPath()});
            File pic = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES), ".thumbnails");
            if (pic.isDirectory()) v.add(new String[]{"miniaturas_pic", "Miniaturas antigas da galeria (Imagens)", pic.getPath()});
            File perdidos = new File(Environment.getExternalStorageDirectory(), "LOST.DIR");
            if (perdidos.isDirectory()) v.add(new String[]{"lost_dir", "Restos de arquivos recuperados (LOST.DIR)", perdidos.getPath()});
        }
        return v;
    }

    private static boolean contemId(JSONArray ids, String id) {
        for (int i = 0; i < ids.length(); i++) if (id.equals(ids.optString(i))) return true;
        return false;
    }

    /** Limpa o que o Android permite (cache do Vlop Clean, miniaturas) e encerra apps em segundo plano. */
    private JSONObject otimizarTudo(boolean simulacao) throws JSONException {
        double antes = diagnostico().getJSONObject("memoria").getDouble("percentual");
        List<File> pastas = new ArrayList<>();
        for (String[] t : alvosDeLimpeza()) pastas.add(new File(t[2]));
        JSONObject limp = Motor.limparPastas(pastas, 1, System.currentTimeMillis(), simulacao);
        JSONObject mem = simulacao ? new JSONObject().put("suportado", true).put("processos_ajustados", 0).put("liberado_bytes", 0).put("nota", "Simulação: nenhum app foi encerrado.") : liberarMemoria();
        return new JSONObject().put("limpeza", limp).put("memoria", mem).put("ram_antes", antes).put("ram_depois", diagnostico().getJSONObject("memoria").getDouble("percentual"));
    }

    /** Dados que não mudam enquanto o app está aberto, para a tela Desempenho. */
    private JSONObject dadosDoAparelho() throws JSONException {
        android.view.WindowManager wm = (android.view.WindowManager) getContext().getSystemService(Context.WINDOW_SERVICE);
        android.view.Display tela = wm.getDefaultDisplay();
        android.util.DisplayMetrics m = new android.util.DisplayMetrics();
        tela.getRealMetrics(m);
        float hz = tela.getRefreshRate(), maxHz = hz;
        for (android.view.Display.Mode modo : tela.getSupportedModes()) maxHz = Math.max(maxHz, modo.getRefreshRate());
        String chip = Build.VERSION.SDK_INT >= 31 ? (Build.SOC_MANUFACTURER + " " + Build.SOC_MODEL).trim() : Build.HARDWARE;
        return new JSONObject().put("fabricante", Build.MANUFACTURER).put("modelo", Build.MODEL).put("android", Build.VERSION.RELEASE).put("sdk", Build.VERSION.SDK_INT)
                .put("patch", Build.VERSION.SECURITY_PATCH).put("chip", chip).put("arquitetura", Build.SUPPORTED_ABIS.length > 0 ? Build.SUPPORTED_ABIS[0] : "")
                .put("largura", Math.min(m.widthPixels, m.heightPixels)).put("altura", Math.max(m.widthPixels, m.heightPixels)).put("densidade", m.densityDpi)
                .put("hz", Math.round(hz)).put("hz_max", Math.round(maxHz)).put("pode_encerrar_apps", Desempenho.podeEncerrar());
    }

    private static final java.util.concurrent.atomic.AtomicBoolean TESTANDO = new java.util.concurrent.atomic.AtomicBoolean();

    private JSONObject testarDesempenho(String tipo) throws Exception {
        if (!TESTANDO.compareAndSet(false, true)) throw new Exception("Já existe um teste rodando. Espere terminar.");
        try {
            JSONObject r = new JSONObject().put("tipo", tipo);
            if (tipo.equals("processador")) {
                int fios = Math.max(1, Math.min(16, Runtime.getRuntime().availableProcessors()));
                return r.put("valor", Testes.processador(fios, 3000)).put("um_nucleo", Testes.processador(1, 2000)).put("nucleos", fios);
            }
            if (tipo.equals("memoria")) return r.put("valor", Testes.memoria(2000));
            if (tipo.equals("armazenamento")) {
                File pasta = getContext().getCacheDir();
                int megas = 128;
                Compactador.conferirEspaco((long) megas << 20, pasta.getUsableSpace());
                return r.put("valor", Testes.gravacao(pasta, megas));
            }
            throw new Exception("Teste desconhecido.");
        } finally {
            TESTANDO.set(false);
        }
    }

    /**
     * RAM: até o Android 13, pede para encerrar os apps instalados que estão em segundo plano (killBackgroundProcesses).
     * Do 14 em diante o sistema não permite, então o Vlop Clean diz isso em vez de fingir que fez. Não mexe no app aberto, no sistema nem no Vlop Clean.
     */
    private JSONObject liberarMemoria() throws JSONException {
        if (!Desempenho.podeEncerrar()) return new JSONObject().put("suportado", false).put("processos_ajustados", 0).put("liberado_bytes", 0)
                .put("nota", "RAM: no Android 14 ou mais novo, o sistema não deixa um app fechar os outros. Ele mesmo libera memória quando precisa.");
        Context c = getContext();
        ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
        PackageManager pm = c.getPackageManager();
        long antes = memoriaDisponivel();
        int n = 0;
        try {
            for (ApplicationInfo ai : pm.getInstalledApplications(0)) {
                boolean sistema = (ai.flags & ApplicationInfo.FLAG_SYSTEM) != 0 && (ai.flags & ApplicationInfo.FLAG_UPDATED_SYSTEM_APP) == 0;
                boolean parado = (ai.flags & ApplicationInfo.FLAG_STOPPED) != 0;
                if (sistema || parado || ai.packageName.equals(c.getPackageName())) continue;
                am.killBackgroundProcesses(ai.packageName);
                n++;
            }
            Thread.sleep(1500);
        } catch (Exception e) {
            return new JSONObject().put("suportado", false).put("processos_ajustados", 0).put("liberado_bytes", 0)
                    .put("nota", "Não consegui encerrar apps em segundo plano neste aparelho.");
        }
        long liberado = Math.max(0, memoriaDisponivel() - antes);
        return new JSONObject().put("suportado", true).put("processos_ajustados", n).put("liberado_bytes", liberado)
                .put("nota", "Pedi ao Android para encerrar os apps parados em segundo plano. Alguns voltam sozinhos, então o efeito costuma durar pouco.");
    }

    private long memoriaDisponivel() {
        long[] m = meminfo();
        if (m[1] >= 0) return m[1];
        ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
        ((ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(mi);
        return mi.availMem;
    }

    private long[] meminfo() {
        try {
            java.io.BufferedReader r = new java.io.BufferedReader(new java.io.FileReader("/proc/meminfo"));
            StringBuilder sb = new StringBuilder();
            String l;
            try { while ((l = r.readLine()) != null) sb.append(l).append('\n'); } finally { r.close(); }
            return Motor.lerMeminfo(sb.toString());
        } catch (Exception e) {
            return new long[]{-1, -1, -1, -1};
        }
    }

    // ------------------------------------------------------------ segurança
    private JSONObject item(String rotulo, Boolean ok, String detalhe, String config) throws JSONException {
        return new JSONObject().put("rotulo", rotulo).put("ok", ok == null ? JSONObject.NULL : ok).put("detalhe", detalhe).put("config", config == null ? JSONObject.NULL : config);
    }

    private JSONObject estadoProtecao() throws JSONException {
        Context c = getContext();
        JSONArray itens = new JSONArray();
        KeyguardManager kg = (KeyguardManager) c.getSystemService(Context.KEYGUARD_SERVICE);
        boolean travado = kg != null && kg.isDeviceSecure();
        itens.put(item("Tela bloqueada com senha, PIN ou biometria", travado, travado ? "Protegida" : "Sem bloqueio: quem pegar o celular vê tudo.", "bloqueio"));

        Boolean protect = null;
        try {
            int v = Settings.Global.getInt(c.getContentResolver(), "package_verifier_enable", -1);
            if (v == 1) protect = true; else if (v == 0) protect = false;
        } catch (Exception e) { /* sem leitura */ }
        itens.put(item("Google Play Protect (verificação de apps)", protect, protect == null ? "Não deu para ler: confira no Play Protect." : protect ? "Ligado" : "Desligado: ligue para o Google checar os apps que você instala.", "playprotect"));

        long dias = Motor.diasDoPatch(Build.VERSION.SECURITY_PATCH, System.currentTimeMillis());
        itens.put(item("Atualização de segurança do sistema", dias < 0 ? null : dias <= 120, dias < 0 ? "Sem informação" : "Última de " + Build.VERSION.SECURITY_PATCH + " (" + dias + " dias atrás)" + (dias > 120 ? ": procure atualização do sistema." : ""), "atualizacao"));

        boolean adb = Settings.Global.getInt(c.getContentResolver(), Settings.Global.ADB_ENABLED, 0) == 1;
        itens.put(item("Depuração USB desligada", !adb, adb ? "Ligada: desligue se você não é desenvolvedor." : "Desligada", "desenvolvedor"));

        String acess = Settings.Secure.getString(c.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        int nAcess = acess == null || acess.trim().isEmpty() ? 0 : acess.split(":").length;
        itens.put(item("Serviços de acessibilidade", nAcess == 0 ? Boolean.TRUE : null, nAcess == 0 ? "Nenhum ligado" : nAcess + " ligado(s): confirme que você reconhece todos (golpes usam isso para controlar o celular).", "acessibilidade"));

        try {
            ConnectivityManager cm = (ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
            Network n = cm.getActiveNetwork();
            NetworkCapabilities nc = n == null ? null : cm.getNetworkCapabilities(n);
            boolean vpn = nc != null && nc.hasTransport(NetworkCapabilities.TRANSPORT_VPN);
            itens.put(item("VPN", vpn ? Boolean.TRUE : null, vpn ? "Ativa" : "Sem VPN (opcional; ajuda em Wi-Fi público)", null));
        } catch (Exception e) { /* ok */ }

        return new JSONObject().put("suportado", true).put("antivirus_ligado", protect == null ? JSONObject.NULL : protect).put("tempo_real_ligado", JSONObject.NULL)
                .put("assinaturas_dias", dias < 0 ? JSONObject.NULL : dias).put("firewall", new JSONArray()).put("itens", itens)
                .put("nota", "O Vlop Clean confere o aparelho e os apps instalados, mas não é um antivírus: o Play Protect do Google continua sendo a proteção em tempo real.");
    }

    private JSONObject verificarApps() throws JSONException {
        Context c = getContext();
        PackageManager pm = c.getPackageManager();
        String acess = String.valueOf(Settings.Secure.getString(c.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES));
        String notif = String.valueOf(Settings.Secure.getString(c.getContentResolver(), "enabled_notification_listeners"));
        JSONArray achados = new JSONArray();
        int analisados = 0;
        List<PackageInfo> pacotes;
        try {
            pacotes = pm.getInstalledPackages(PackageManager.GET_PERMISSIONS);
        } catch (Exception e) {
            throw new JSONException("Não consegui listar os apps deste aparelho.");
        }
        List<String> lojas = java.util.Arrays.asList("com.android.vending", "com.sec.android.app.samsungapps", "com.huawei.appmarket", "com.xiaomi.mipicks", "com.amazon.venezia", "com.heytap.market", "com.vivo.appstore", "com.oppo.market", "com.android.packageinstaller.noop");
        for (PackageInfo pi : pacotes) {
            ApplicationInfo ai = pi.applicationInfo;
            if (ai == null || pi.packageName.equals(c.getPackageName())) continue;
            if ((ai.flags & ApplicationInfo.FLAG_SYSTEM) != 0) continue;
            analisados++;
            String instalador = null;
            try { instalador = pm.getInstallerPackageName(pi.packageName); } catch (Exception e) { /* sem leitura */ }
            boolean fora = instalador == null || !lojas.contains(instalador);
            boolean acessivel = acess.contains(pi.packageName + "/");
            boolean ouve = notif.contains(pi.packageName + "/");
            boolean sobrepoe = false, lerSms = false, admin = false, sms = false, smsEnviar = false;
            if (pi.requestedPermissions != null) {
                for (String p : pi.requestedPermissions) {
                    if ("android.permission.SYSTEM_ALERT_WINDOW".equals(p)) sobrepoe = true;
                    if ("android.permission.READ_SMS".equals(p)) sms = true;
                    if ("android.permission.SEND_SMS".equals(p)) smsEnviar = true;
                    if ("android.permission.BIND_DEVICE_ADMIN".equals(p)) admin = true;
                }
            }
            lerSms = sms && smsEnviar;
            if (sobrepoe) sobrepoe = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || appSobrepoe(pi.packageName);
            boolean depuravel = (ai.flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
            String[] r = Motor.riscoDoApp(fora, acessivel, sobrepoe, lerSms, ouve, admin, depuravel);
            if (r == null) continue;
            String nome = String.valueOf(pm.getApplicationLabel(ai));
            achados.put(new JSONObject().put("caminho", nome + " (" + pi.packageName + ")").put("nivel", r[0]).put("motivo", r[1]));
        }
        return new JSONObject().put("analisados", analisados).put("achados", achados);
    }

    /** Todos os apps que a pessoa instalou (sem os do sistema e sem o próprio Vlop Clean), com o tamanho do app e a data da última atualização. */
    private JSONArray programasDoAparelho() throws JSONException {
        Context c = getContext();
        PackageManager pm = c.getPackageManager();
        JSONArray lista = new JSONArray();
        for (PackageInfo pi : pm.getInstalledPackages(0)) {
            ApplicationInfo ai = pi.applicationInfo;
            if (ai == null || (ai.flags & ApplicationInfo.FLAG_SYSTEM) != 0 || pi.packageName.equals(c.getPackageName())) continue;
            long bytes = new File(ai.sourceDir).length();
            if (ai.splitSourceDirs != null) for (String d : ai.splitSourceDirs) bytes += new File(d).length();
            java.text.SimpleDateFormat f = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.ROOT);
            lista.put(new JSONObject().put("id", pi.packageName).put("nome", String.valueOf(pm.getApplicationLabel(ai))).put("editora", "")
                    .put("versao", pi.versionName == null ? "" : pi.versionName).put("bytes", bytes).put("instaladoEm", f.format(new java.util.Date(pi.lastUpdateTime)))
                    .put("local", pi.packageName).put("sistema", false).put("silencioso", false).put("icone", iconeDoApp(pm, ai)));
        }
        return lista;
    }

    /** Ícone do app em PNG pequeno (96 px) já em base64, para a lista de desinstalar. Vazio se não der. */
    private String iconeDoApp(PackageManager pm, ApplicationInfo ai) {
        try {
            android.graphics.drawable.Drawable d = pm.getApplicationIcon(ai);
            int t = 96;
            android.graphics.Bitmap b = android.graphics.Bitmap.createBitmap(t, t, android.graphics.Bitmap.Config.ARGB_8888);
            android.graphics.Canvas cv = new android.graphics.Canvas(b);
            d.setBounds(0, 0, t, t);
            d.draw(cv);
            java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
            b.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, o);
            b.recycle();
            return android.util.Base64.encodeToString(o.toByteArray(), android.util.Base64.NO_WRAP);
        } catch (Throwable e) {
            return "";
        }
    }

    /** Abre a confirmação do Android para desinstalar (um toque em OK). Só pacotes que estão instalados e que não são o próprio Vlop Clean. */
    @PluginMethod
    public void desinstalarApp(final PluginCall call) {
        String pacote = call.getString("pacote", "");
        try {
            if (!pacote.matches("[A-Za-z0-9_]+(\\.[A-Za-z0-9_]+)+") || pacote.equals(getContext().getPackageName())) { call.reject("App não permitido."); return; }
            getContext().getPackageManager().getPackageInfo(pacote, 0);
            Intent i = new Intent(Intent.ACTION_DELETE, Uri.parse("package:" + pacote));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (PackageManager.NameNotFoundException e) {
            call.reject("Esse app não está mais instalado.");
        } catch (Exception e) {
            call.reject("Não consegui abrir a desinstalação.");
        }
    }

    /** Abre a tela de informações do app no Android (permissões, armazenamento, forçar parada). */
    @PluginMethod
    public void detalhesApp(final PluginCall call) {
        String pacote = call.getString("pacote", "");
        if (!pacote.matches("[A-Za-z0-9_]+(\\.[A-Za-z0-9_]+)+")) { call.reject("App não permitido."); return; }
        try {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pacote));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Não consegui abrir os detalhes.");
        }
    }

    /** Lista simples dos apps instalados pelo usuário (para o alerta de app novo e o relatório da semana). */
    private JSONObject appsInstalados() throws JSONException {
        Context c = getContext();
        PackageManager pm = c.getPackageManager();
        JSONArray lista = new JSONArray();
        List<String> lojas = java.util.Arrays.asList("com.android.vending", "com.sec.android.app.samsungapps", "com.huawei.appmarket", "com.xiaomi.mipicks", "com.amazon.venezia");
        for (PackageInfo pi : pm.getInstalledPackages(0)) {
            ApplicationInfo ai = pi.applicationInfo;
            if (ai == null || (ai.flags & ApplicationInfo.FLAG_SYSTEM) != 0) continue;
            String por = null;
            try { por = pm.getInstallerPackageName(pi.packageName); } catch (Exception e) { /* sem leitura */ }
            boolean suite = Suite.app(pi.packageName) != null || pi.packageName.equals(c.getPackageName());
            boolean origemConhecida = suite || (por != null && (lojas.contains(por) || por.equals(c.getPackageName())));
            lista.put(new JSONObject().put("pacote", pi.packageName).put("nome", String.valueOf(pm.getApplicationLabel(ai))).put("versao", pi.versionName == null ? "" : pi.versionName)
                    .put("foraDaLoja", !origemConhecida).put("instaladoEm", pi.firstInstallTime));
        }
        return new JSONObject().put("apps", lista);
    }

    /** Procura APKs soltos nas pastas e avalia cada um sem instalar (poderes pedidos, assinatura, arquivo corrompido). */
    private JSONObject verificarApks(List<File> raizes) throws JSONException {
        JSONArray achados = new JSONArray();
        int[] analisados = {0};
        for (File r : raizes) procurarApks(r, 0, achados, analisados);
        return new JSONObject().put("analisados", analisados[0]).put("achados", achados);
    }

    private void procurarApks(File pasta, int nivel, JSONArray achados, int[] analisados) throws JSONException {
        File[] filhos = pasta.listFiles();
        if (filhos == null || nivel > 4 || analisados[0] >= 300) return;
        for (File f : filhos) {
            if (f.getName().equals(Motor.QUARENTENA)) continue;
            if (f.isDirectory()) { procurarApks(f, nivel + 1, achados, analisados); continue; }
            if (!f.getName().toLowerCase(java.util.Locale.ROOT).endsWith(".apk")) continue;
            analisados[0]++;
            String[] r = Suite.avaliarApk(getContext(), f);
            if (r != null) achados.put(new JSONObject().put("caminho", f.getPath()).put("nivel", r[0]).put("motivo", r[1]));
        }
    }

    private boolean appSobrepoe(String pacote) {
        try {
            AppOpsManager ao = (AppOpsManager) getContext().getSystemService(Context.APP_OPS_SERVICE);
            int uid = getContext().getPackageManager().getApplicationInfo(pacote, 0).uid;
            return ao.checkOpNoThrow("android:system_alert_window", uid, pacote) == AppOpsManager.MODE_ALLOWED;
        } catch (Exception e) {
            return false;
        }
    }

    // ------------------------------------------------------------------ cofre pessoal: digital, rosto ou padrão do celular
    private CofreBio.Resultado resultadoDoCofre(final PluginCall call) {
        return new CofreBio.Resultado() {
            @Override
            public void ok(String valor) {
                JSObject o = new JSObject();
                o.put("valor", valor);
                call.resolve(o);
            }

            @Override
            public void erro(String codigo, String mensagem) {
                call.reject(mensagem, codigo);
            }
        };
    }

    @PluginMethod
    public void cofreBioEstado(PluginCall call) {
        JSObject o = new JSObject();
        o.put("disponivel", CofreBio.disponivel(getContext()));
        o.put("ativo", CofreBio.ativo(getContext(), call.getString("conta", "")));
        call.resolve(o);
    }

    @PluginMethod
    public void cofreBioGuardar(final PluginCall call) {
        final String conta = call.getString("conta", "");
        final String segredo = call.getString("segredo", "");
        if (conta.isEmpty() || segredo.isEmpty()) { call.reject("Faltou a conta ou o segredo.", "erro"); return; }
        final CofreBio.Resultado r = resultadoDoCofre(call);
        getActivity().runOnUiThread(new Runnable() {
            @Override
            public void run() {
                CofreBio.guardar(getActivity(), conta, segredo, r);
            }
        });
    }

    @PluginMethod
    public void cofreBioAbrir(final PluginCall call) {
        final String conta = call.getString("conta", "");
        final CofreBio.Resultado r = resultadoDoCofre(call);
        getActivity().runOnUiThread(new Runnable() {
            @Override
            public void run() {
                CofreBio.abrir(getActivity(), conta, r);
            }
        });
    }

    @PluginMethod
    public void cofreBioApagar(PluginCall call) {
        CofreBio.apagar(getContext(), call.getString("conta", ""));
        call.resolve();
    }

    @PluginMethod
    public void cofreProteger(PluginCall call) {
        CofreBio.proteger(getActivity(), Boolean.TRUE.equals(call.getBoolean("ligado", false)));
        call.resolve();
    }

    // ------------------------------------------------------------ leitor de documentos (PDF, Word, Excel, PowerPoint, texto)

    private void resolverDocumento(final PluginCall call, final Uri uri) {
        getBridge().execute(new Runnable() {
            @Override
            public void run() {
                try {
                    String[] r = Documentos.copiarParaCache(getContext(), uri);
                    JSObject s = new JSObject();
                    s.put("caminho", r[0]);
                    s.put("nome", r[1]);
                    call.resolve(s);
                } catch (Exception e) {
                    call.reject(e.getMessage() == null ? "Não consegui abrir o arquivo." : e.getMessage());
                }
            }
        });
    }

    /** Arquivo que outro app mandou abrir com o Vlop Clean (toque num PDF, Word, Excel…). Entrega uma vez. */
    @PluginMethod
    public void documentoPedido(final PluginCall call) {
        Uri u = Documentos.pedido;
        Documentos.pedido = null;
        if (u == null) {
            JSObject s = new JSObject();
            s.put("caminho", JSObject.NULL);
            s.put("nome", "");
            call.resolve(s);
            return;
        }
        resolverDocumento(call, u);
    }

    /** Seletor de arquivos do sistema: não pede permissão nenhuma. */
    @PluginMethod
    public void escolherDocumento(final PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
            "application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            "text/csv", "text/comma-separated-values", "text/plain", "text/markdown", "application/json", "application/xml", "text/xml", "application/rtf", "application/octet-stream"});
        startActivityForResult(call, i, "aoEscolherDocumento");
    }

    @ActivityCallback
    private void aoEscolherDocumento(PluginCall call, ActivityResult resultado) {
        if (call == null) return;
        Intent dados = resultado == null ? null : resultado.getData();
        if (resultado == null || resultado.getResultCode() != android.app.Activity.RESULT_OK || dados == null || dados.getData() == null) {
            JSObject s = new JSObject();
            s.put("caminho", JSObject.NULL);
            s.put("nome", "");
            call.resolve(s);
            return;
        }
        resolverDocumento(call, dados.getData());
    }

    @PluginMethod
    public void lerArquivo(final PluginCall call) {
        final File f = new File(call.getString("caminho", ""));
        getBridge().execute(new Runnable() {
            @Override
            public void run() {
                try {
                    if (!f.isFile() || !Documentos.tipoPermitido(f.getName())) throw new java.io.IOException("O arquivo não existe ou não é de um tipo que o leitor abre.");
                    JSObject s = new JSObject();
                    s.put("base64", Documentos.paraBase64(Documentos.ler(f)));
                    call.resolve(s);
                } catch (Exception e) { call.reject(e.getMessage() == null ? "Não consegui ler o arquivo." : e.getMessage()); }
            }
        });
    }

    @PluginMethod
    public void gravarArquivo(final PluginCall call) {
        final String caminho = call.getString("caminho", "");
        final String b64 = call.getString("base64", "");
        getBridge().execute(new Runnable() {
            @Override
            public void run() {
                try {
                    File f = new File(caminho);
                    File cache = getContext().getCacheDir();
                    // só grava dentro do cache do app ou onde a pessoa liberou "Acesso a todos os arquivos"
                    if (!f.getCanonicalPath().startsWith(cache.getCanonicalPath()) && !temAcessoATudo()) throw new java.io.IOException("Libere “Acesso a todos os arquivos” para o Vlop Clean para salvar neste lugar.");
                    Documentos.gravar(f, Documentos.deBase64(b64));
                    call.resolve();
                } catch (Exception e) { call.reject(e.getMessage() == null ? "Não consegui salvar." : e.getMessage()); }
            }
        });
    }

    @PluginMethod
    public void salvarCopia(final PluginCall call) {
        final String nome = call.getString("nome", "documento");
        final String b64 = call.getString("base64", "");
        getBridge().execute(new Runnable() {
            @Override
            public void run() {
                try {
                    JSObject s = new JSObject();
                    s.put("onde", Documentos.salvarCopia(getContext(), nome, Documentos.deBase64(b64)));
                    call.resolve(s);
                } catch (Exception e) { call.reject(e.getMessage() == null ? "Não consegui salvar a cópia." : e.getMessage()); }
            }
        });
    }

    @PluginMethod
    public void compartilhar(final PluginCall call) {
        final String nome = call.getString("nome", "documento");
        final String mime = call.getString("mime", "");
        final String b64 = call.getString("base64", "");
        getBridge().execute(new Runnable() {
            @Override
            public void run() {
                try {
                    Documentos.compartilhar(getActivity(), nome, mime, Documentos.deBase64(b64));
                    call.resolve();
                } catch (Exception e) { call.reject(e.getMessage() == null ? "Não consegui compartilhar." : e.getMessage()); }
            }
        });
    }

    @PluginMethod
    public void imprimirPdf(final PluginCall call) {
        final String nome = call.getString("nome", "documento");
        final String b64 = call.getString("base64", "");
        getBridge().execute(new Runnable() {
            @Override
            public void run() {
                try {
                    Documentos.imprimirPdf(getActivity(), nome, Documentos.deBase64(b64));
                    call.resolve();
                } catch (Exception e) { call.reject(e.getMessage() == null ? "Não consegui imprimir." : e.getMessage()); }
            }
        });
    }

    @PluginMethod
    public void imprimirHtml(final PluginCall call) {
        Documentos.imprimirHtml(getActivity(), call.getString("nome", "documento"), call.getString("html", ""));
        call.resolve();
    }
}
