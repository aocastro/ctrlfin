# CtrlFin — Guia de Build Mobile (Android & iOS)

Este projeto usa [Capacitor](https://capacitorjs.com/) para empacotar a aplicação web CtrlFin em apps nativos **Android** (`com.ctrlfin.app`) e **iOS** (`com.ctrlfin.app`).

Por padrão, o app carrega `https://ctrlfin.vercel.app` (configurado em `capacitor.config.ts`). Para apontar para um ambiente local ou staging, defina a variável `CAPACITOR_SERVER_URL` antes de rodar o sync.

## Pré-requisitos

### Comum
- Node.js 18+ e npm
- Dependências instaladas (`npm install`)

### Android
- Android Studio (com Android SDK e SDK Platform-Tools configurados)
- JDK 17+ (geralmente incluído no Android Studio)
- Variável `ANDROID_HOME` configurada (opcional para builds via terminal)

### iOS
- macOS com Xcode instalado
- CocoaPods (`brew install cocoapods`) ou Swift Package Manager (conforme configurado pelo Capacitor 9)
- Conta Apple Developer (obrigatória para dispositivos físicos, TestFlight e App Store)

## Sincronizando o projeto

Sempre que alterar `capacitor.config.ts` ou assets em `public/`, execute:

```bash
npm run cap:sync
```

Para testar contra um servidor diferente da produção:

```bash
CAPACITOR_SERVER_URL="https://seu-preview.vercel.app" npm run cap:sync
```

---

## Android — APK e AAB

### 1. Abrir no Android Studio

```bash
npm run cap:android
```

### 2. Gerar APK de debug (testes rápidos)

Pelo Android Studio:
- Menu **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

Ou via terminal:

```bash
cd android
./gradlew assembleDebug
```

O APK será gerado em:
`android/app/build/outputs/apk/debug/app-debug.apk`

### 3. Gerar APK/AAB assinado (Google Play)

1. Crie uma keystore de release (caso ainda não tenha) e guarde-a em local seguro (nunca commite):
   ```bash
   keytool -genkey -v -keystore ctrlfin-release.keystore -alias ctrlfin -keyalg RSA -keysize 2048 -validity 10000
   ```
2. No Android Studio, acesse **Build > Generate Signed Bundle / APK...**.
3. Escolha **Android App Bundle** (`.aab`) para publicação na Google Play Store (ou **APK** para distribuição direta).
4. Selecione a keystore, informe as senhas/alias e escolha o build variant **release**.

Ou via terminal (após configurar `signingConfigs` em `android/app/build.gradle`):

```bash
cd android
./gradlew bundleRelease
```

O AAB será gerado em:
`android/app/build/outputs/bundle/release/app-release.aab`

---

## iOS — IPA e TestFlight

### 1. Abrir no Xcode

```bash
npm run cap:ios
```

### 2. Configurar assinatura

1. No Xcode, selecione o projeto **App** no navegador à esquerda.
2. Em **Targets > App > Signing & Capabilities**:
   - Ative **Automatically manage signing**.
   - Selecione seu **Team** da Apple Developer.
   - Confirme o **Bundle Identifier**: `com.ctrlfin.app`.

### 3. Testar no simulador ou dispositivo

- Selecione o simulador ou iPhone conectado na barra superior.
- Pressione **Run** (`Cmd + R`).

### 4. Gerar Archive, IPA e enviar ao TestFlight

1. Na barra superior do Xcode, selecione o destino **Any iOS Device (arm64)**.
2. Atualize **Version** (e.g. `1.0.0`) e **Build** (e.g. `1`) se necessário.
3. Acesse **Product > Archive**.
4. Ao finalizar, o **Organizer** será aberto automaticamente.
5. Clique em **Distribute App**:
   - Escolha **App Store Connect** > **Upload** para enviar diretamente ao **TestFlight**.
   - Ou escolha **Ad Hoc** / **Release Testing** / **Export** para gerar um arquivo `.ipa`.
6. No [App Store Connect](https://appstoreconnect.apple.com/), aguarde o processamento do build na aba **TestFlight** e libere para testadores internos/externos.

---

## Observações

- Artefatos gerados (`android/app/build`, `android/.gradle`, `android/local.properties`, `ios/App/Pods`, `ios/App/build`, `*.apk`, `*.aab`, `*.ipa`) estão no `.gitignore`.
- O service worker (`public/sw.js`) faz cache apenas de `/manifest.json`, `/icon-192.png` e `/icon-512.png`, usa estratégia *network-first* para navegação e nunca faz cache de rotas `/api/*`.
- O componente `src/components/pwa-register.tsx` registra `/sw.js` apenas em produção (`NODE_ENV === "production"`).
