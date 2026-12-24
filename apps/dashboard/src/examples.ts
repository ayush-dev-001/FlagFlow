export function examples(key: string) {
  const path = '/v1/flags/' + key + '/evaluate?userId=';
  return {
    cURL: {
      help: 'Run in a Bash shell with both variables exported. Use a test ID from your app.',
      code: `curl --fail-with-body --max-time 5 \\
  "$FLAGFLOW_URL${path}U001" \\
  -H "x-api-key: $FLAGFLOW_API_KEY"`,
    },
    'Node.js': {
      help: 'Save as flag.mjs and run node flag.mjs with Node 20 or newer.',
      code: `async function isEnabled(userId) {
  const url = process.env.FLAGFLOW_URL + '${path}';
  const response = await fetch(url + encodeURIComponent(userId), {
    headers: { 'x-api-key': process.env.FLAGFLOW_API_KEY },
    redirect: 'error',
    signal: AbortSignal.timeout(2000)
  });
  if (!response.ok) throw new Error('FlagFlow HTTP ' + response.status);
  return (await response.json()).enabled === true;
}

console.log(await isEnabled('U001'));`,
    },
    Python: {
      help: 'Save as flag.py. Install requests with python -m pip install requests, then run python flag.py.',
      code: `import os
import requests

def is_enabled(user_id):
    response = requests.get(
        os.environ["FLAGFLOW_URL"] + "${path.split('?')[0]}",
        params={"userId": user_id},
        headers={"x-api-key": os.environ["FLAGFLOW_API_KEY"]},
        timeout=2, allow_redirects=False,
    )
    response.raise_for_status()
    return response.json()["enabled"] is True

print(is_enabled("U001"))`,
    },
    Java: {
      help: 'Java 17+ with Jackson Databind 2.x on the classpath. Run the FlagCheck main method.',
      code: `import java.io.IOException;
import java.net.*;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import com.fasterxml.jackson.databind.ObjectMapper;

public class FlagCheck {
  static final HttpClient client = HttpClient.newHttpClient();

  static boolean isEnabled(String userId) throws Exception {
    String url = System.getenv("FLAGFLOW_URL") + "${path}"
        + URLEncoder.encode(userId, StandardCharsets.UTF_8);
    var request = HttpRequest.newBuilder(URI.create(url))
        .timeout(Duration.ofSeconds(2))
        .header("x-api-key", System.getenv("FLAGFLOW_API_KEY"))
        .GET().build();
    var response = client.send(request, HttpResponse.BodyHandlers.ofString());
    if (response.statusCode() != 200)
      throw new IOException("FlagFlow HTTP " + response.statusCode());
    return new ObjectMapper().readTree(response.body()).path("enabled").asBoolean(false);
  }

  public static void main(String[] args) throws Exception {
    System.out.println(isEnabled("U001"));
  }
}`,
    },
    PHP: {
      help: 'Save as flag.php and run php flag.php with PHP 8 and the cURL extension.',
      code: `<?php
function isEnabled(string $userId): bool {
    $url = getenv('FLAGFLOW_URL') . '${path}';
    $ch = curl_init($url . rawurlencode($userId));
    curl_setopt_array($ch, [
        CURLOPT_HTTPHEADER => ['x-api-key: ' . getenv('FLAGFLOW_API_KEY')],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 2,
    ]);
    $body = curl_exec($ch);
    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    if ($body === false || $status !== 200) {
        throw new RuntimeException("FlagFlow HTTP $status");
    }
    return json_decode($body, true, 512, JSON_THROW_ON_ERROR)['enabled'] === true;
}

var_export(isEnabled('U001'));`,
    },
  };
}
