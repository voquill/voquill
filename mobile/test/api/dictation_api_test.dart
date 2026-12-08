import 'dart:convert';
import 'dart:typed_data';

import 'package:app/api/dictation_api.dart';
import 'package:app/model/api_key_model.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

void main() {
  test('Gemini without a model uses one that is still served', () async {
    final client = MockClient((request) async {
      // gemini-2.0-flash was shut down on 2026-06-01.
      if (request.url.path.contains('gemini-2.0-flash')) {
        return http.Response('{"error":{"code":404}}', 404);
      }
      expect(
        request.url.path,
        '/v1beta/models/gemini-3.6-flash:generateContent',
      );
      return http.Response(
        jsonEncode({
          'candidates': [
            {
              'content': {
                'parts': [
                  {'text': 'hello'},
                ],
              },
            },
          ],
        }),
        200,
      );
    });

    final result = await http.runWithClient(() async {
      final session = ByokDictationSession(
        apiKey: 'test-key',
        provider: ApiKeyProvider.gemini,
      );
      await session.start(sampleRate: 16000);
      session.sendAudio(Uint8List(2));
      return session.finalize();
    }, () => client);

    expect(result.text, 'hello');
  });
}
