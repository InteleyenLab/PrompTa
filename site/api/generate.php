<?php
// api/generate.php - Micro-Proxy seguro para Prompta en Hostinger
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

$secretsFile = __DIR__ . '/secrets.php';
$secrets = file_exists($secretsFile) ? require $secretsFile : [];
$apiKey = getenv('GROQ_API_KEY') ?: ($secrets['GROQ_API_KEY'] ?? '');

if (empty($apiKey) || $apiKey === 'TU_API_KEY_DE_GROQ') {
    http_response_code(500);
    echo json_encode([
        'error' => [
            'message' => 'Falta configurar GROQ_API_KEY en el servidor (variable de entorno o api/secrets.php).',
            'type' => 'server_configuration_error'
        ]
    ]);
    exit;
}
$rawInput = file_get_contents('php://input');
$input = json_decode($rawInput, true);

if (!$input || empty($input['messages'])) {
    http_response_code(400);
    echo json_encode([
        'error' => [
            'message' => 'Payload inválido o mensajes vacíos',
            'type' => 'invalid_request_error'
        ]
    ]);
    exit;
}

$model = !empty($input['model']) ? $input['model'] : 'qwen/qwen3.8-27b';
$messages = $input['messages'];
$temperature = isset($input['temperature']) ? floatval($input['temperature']) : 0.6;
$maxTokens = isset($input['max_tokens']) ? intval($input['max_tokens']) : 1500;

$payload = json_encode([
    'model' => $model,
    'messages' => $messages,
    'temperature' => $temperature,
    'max_tokens' => $maxTokens
]);

$ch = curl_init('https://api.groq.com/openai/v1/chat/completions');
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_HTTPHEADER, [
    'Authorization: Bearer ' . $apiKey,
    'Content-Type: application/json',
    'User-Agent: Prompta/2.0'
]);
curl_setopt($ch, CURLOPT_POSTFIELDS, $payload);
curl_setopt($ch, CURLOPT_TIMEOUT, 30);

$response = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
$curlError = curl_error($ch);
curl_close($ch);

if ($response === false) {
    http_response_code(502);
    echo json_encode([
        'error' => [
            'message' => 'Error de conexión con el proveedor de IA: ' . $curlError,
            'type' => 'upstream_error'
        ]
    ]);
    exit;
}

http_response_code($httpCode ?: 200);
echo $response;
