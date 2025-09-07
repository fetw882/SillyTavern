#!/bin/bash
# SillyTavern SaaS 启动脚本

echo "🚀 启动 SillyTavern SaaS 实例..."

# 检查环境变量
if [ -z "$SAAS_USER_TOKEN" ]; then
    echo "❌ 缺少 SAAS_USER_TOKEN 环境变量"
    exit 1
fi

if [ -z "$SAAS_BACKEND_URL" ]; then
    export SAAS_BACKEND_URL="http://host.docker.internal:3000"
fi

# 设置SillyTavern配置
echo "🔧 配置 SillyTavern..."

# 创建用户配置目录
export ST_USER_DIR="/app/data/saas-user-${SAAS_USER_ID:-default}"
mkdir -p "$ST_USER_DIR"

# 预配置saas-bridge扩展
mkdir -p "$ST_USER_DIR/extensions/third-party"
cp -r /app/extensions/saas-bridge "$ST_USER_DIR/extensions/third-party/"

# 创建基础配置文件
cat > "$ST_USER_DIR/config.conf" << EOF
{
  "enableExtensions": true,
  "listen": true,
  "whitelist": false,
  "dataRoot": "$ST_USER_DIR",
  "autorun": false,
  "basicAuthMode": false,
  "enableCorsProxy": true,
  "disableThumbnails": false,
  "disableAutoInstall": false
}
EOF

# 预设API配置
cat > "$ST_USER_DIR/settings.json" << EOF
{
  "api_url_openai": "$SAAS_BACKEND_URL/v1",
  "api_key_openai": "$SAAS_USER_TOKEN",
  "api_provider": "openai",
  "reverse_proxy": true,
  "legacy_streaming": false,
  "streaming": true,
  "openai_model": "gemini-2.5-flash"
}
EOF

# 设置全局变量供JavaScript使用
cat > "$ST_USER_DIR/public/saas-config.js" << EOF
window.SAAS_BACKEND_URL = "$SAAS_BACKEND_URL";
window.SAAS_USER_TOKEN = "$SAAS_USER_TOKEN";
window.SAAS_USER_ID = "$SAAS_USER_ID";
EOF

echo "✅ SillyTavern 配置完成"
echo "🌐 用户ID: ${SAAS_USER_ID}"
echo "🔑 Token: ${SAAS_USER_TOKEN:0:8}..."
echo "🔗 后端: $SAAS_BACKEND_URL"

# 启动SillyTavern
echo "🎭 启动 SillyTavern 服务..."
cd /app
exec node server.js --dataRoot="$ST_USER_DIR" --enableExtensions=true --listen --port=8000
