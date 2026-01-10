export const loginPageHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Login - Copilot API</title>
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
      background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
    }
    .container {
      background: rgba(255, 255, 255, 0.05);
      backdrop-filter: blur(10px);
      border-radius: 16px;
      padding: 40px;
      max-width: 420px;
      width: 90%;
      text-align: center;
      border: 1px solid rgba(255, 255, 255, 0.1);
    }
    h1 {
      font-size: 24px;
      margin-bottom: 8px;
    }
    .subtitle {
      color: #888;
      margin-bottom: 32px;
    }
    .step {
      display: none;
    }
    .step.active {
      display: block;
    }
    .loader {
      width: 40px;
      height: 40px;
      border: 3px solid rgba(255, 255, 255, 0.1);
      border-top-color: #4ade80;
      border-radius: 50%;
      animation: spin 1s linear infinite;
      margin: 20px auto;
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    .user-code {
      font-size: 36px;
      font-weight: bold;
      letter-spacing: 4px;
      background: linear-gradient(90deg, #4ade80, #22d3ee);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
      margin: 24px 0;
    }
    .btn {
      display: inline-block;
      padding: 14px 28px;
      background: linear-gradient(90deg, #4ade80, #22d3ee);
      color: #1a1a2e;
      text-decoration: none;
      border-radius: 8px;
      font-weight: 600;
      font-size: 16px;
      border: none;
      cursor: pointer;
      transition: transform 0.2s, box-shadow 0.2s;
    }
    .btn:hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 20px rgba(74, 222, 128, 0.3);
    }
    .waiting {
      color: #888;
      margin-top: 24px;
      font-size: 14px;
    }
    .waiting .dots::after {
      content: '';
      animation: dots 1.5s steps(4, end) infinite;
    }
    @keyframes dots {
      0%, 20% { content: ''; }
      40% { content: '.'; }
      60% { content: '..'; }
      80%, 100% { content: '...'; }
    }
    .api-key-box {
      background: rgba(0, 0, 0, 0.3);
      border-radius: 8px;
      padding: 16px;
      margin: 24px 0;
      word-break: break-all;
      font-family: monospace;
      font-size: 14px;
      position: relative;
    }
    .copy-btn {
      position: absolute;
      right: 8px;
      top: 8px;
      background: rgba(255, 255, 255, 0.1);
      border: none;
      color: #fff;
      padding: 6px 12px;
      border-radius: 4px;
      cursor: pointer;
      font-size: 12px;
    }
    .copy-btn:hover {
      background: rgba(255, 255, 255, 0.2);
    }
    .success-icon {
      font-size: 48px;
      margin-bottom: 16px;
    }
    .error-message {
      background: rgba(239, 68, 68, 0.2);
      border: 1px solid rgba(239, 68, 68, 0.3);
      border-radius: 8px;
      padding: 16px;
      margin: 24px 0;
      color: #fca5a5;
    }
    .username {
      color: #4ade80;
      font-weight: 600;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>Copilot API</h1>
    <p class="subtitle">Authenticate with GitHub</p>

    <div id="loading" class="step active">
      <div class="loader"></div>
      <p>Starting authentication...</p>
    </div>

    <div id="code-step" class="step">
      <p>Enter this code on GitHub:</p>
      <div class="user-code" id="user-code"></div>
      <a id="github-link" href="#" target="_blank" class="btn">Open GitHub</a>
      <p class="waiting">Waiting for authorization<span class="dots"></span></p>
    </div>

    <div id="success" class="step">
      <div class="success-icon">✓</div>
      <p>Welcome, <span id="username" class="username"></span>!</p>
      <p style="margin-top: 8px; color: #888;">Your API Key:</p>
      <div class="api-key-box">
        <span id="api-key"></span>
        <button class="copy-btn" onclick="copyApiKey()">Copy</button>
      </div>
      <p style="color: #888; font-size: 14px;">
        Use this key in the Authorization header:<br>
        <code style="color: #4ade80;">Authorization: Bearer YOUR_API_KEY</code>
      </p>
    </div>

    <div id="error" class="step">
      <div class="success-icon" style="color: #ef4444;">✗</div>
      <p class="error-message" id="error-message"></p>
      <button class="btn" onclick="retry()">Try Again</button>
    </div>
  </div>

  <script>
    let deviceCode = null;
    let pollInterval = 5;

    function showStep(stepId) {
      document.querySelectorAll('.step').forEach(s => s.classList.remove('active'));
      document.getElementById(stepId).classList.add('active');
    }

    async function startAuth() {
      try {
        const response = await fetch('/auth/device', { method: 'POST' });
        if (!response.ok) {
          throw new Error('Failed to start authentication');
        }
        const data = await response.json();
        deviceCode = data.device_code;
        pollInterval = data.interval || 5;
        document.getElementById('user-code').textContent = data.user_code;
        document.getElementById('github-link').href = data.verification_uri;
        showStep('code-step');
        pollForToken();
      } catch (err) {
        document.getElementById('error-message').textContent = err.message;
        showStep('error');
      }
    }

    async function pollForToken() {
      try {
        const response = await fetch('/auth/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ device_code: deviceCode })
        });
        if (response.status === 202) {
          const data = await response.json();
          if (data.interval) {
            pollInterval = data.interval;
          }
          setTimeout(pollForToken, pollInterval * 1000);
          return;
        }
        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.message || data.error || 'Authentication failed');
        }
        const data = await response.json();
        document.getElementById('username').textContent = data.username;
        document.getElementById('api-key').textContent = data.api_key;
        showStep('success');
      } catch (err) {
        document.getElementById('error-message').textContent = err.message;
        showStep('error');
      }
    }

    function copyApiKey() {
      const apiKey = document.getElementById('api-key').textContent;
      navigator.clipboard.writeText(apiKey).then(() => {
        const btn = document.querySelector('.copy-btn');
        btn.textContent = 'Copied!';
        setTimeout(() => btn.textContent = 'Copy', 2000);
      });
    }

    function retry() {
      showStep('loading');
      startAuth();
    }

    startAuth();
  </script>
</body>
</html>
`
