using System.Net;
using System.Text;
using InterviewOrbit.Api.Transcription;
using Microsoft.Extensions.Configuration;

namespace InterviewOrbit.Api.Tests;

/// <summary>
/// Checks the request the Deepgram adapter actually sends. ADR-004 depends on the model and the filler-word flag,
/// so a change to either one has to fail a test, not just a code review.
/// </summary>
public class DeepgramProviderTests
{
    private sealed class RecordingHandler(string json) : HttpMessageHandler
    {
        public HttpRequestMessage? Request;
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Request = request;
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(json, Encoding.UTF8, "application/json"),
            });
        }
    }

    private const string DeepgramReply = """
        {"results":{"channels":[{"alternatives":[{"transcript":"I um planned it",
          "words":[{"word":"i","start":0.0,"end":0.2},{"word":"um","start":0.3,"end":0.6},
                   {"word":"planned","start":0.7,"end":1.1},{"word":"it","start":1.2,"end":1.3}]}]}]}}
        """;

    private static (DeepgramTranscriptionProvider provider, RecordingHandler handler) Build()
    {
        var handler = new RecordingHandler(DeepgramReply);
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Deepgram:ApiKey"] = "test-key" })
            .Build();
        return (new DeepgramTranscriptionProvider(new HttpClient(handler), config), handler);
    }

    [Fact]
    public async Task Requests_nova2_with_filler_words_kept()
    {
        var (provider, handler) = Build();

        await provider.TranscribeAsync(new byte[] { 1, 2, 3 }, "audio/webm", CancellationToken.None);

        var query = handler.Request!.RequestUri!.Query;
        Assert.Contains("model=nova-2", query);
        Assert.Contains("filler_words=true", query);
        Assert.DoesNotContain("nova-3", query);
        Assert.Equal("Token", handler.Request.Headers.Authorization?.Scheme);
    }

    [Fact]
    public async Task Returns_the_filler_word_from_the_provider_reply()
    {
        var (provider, _) = Build();

        var result = await provider.TranscribeAsync(new byte[] { 1 }, "audio/webm", CancellationToken.None);

        Assert.Equal("I um planned it", result.Text);
        Assert.Contains(result.Words, w => w.Word == "um");
        Assert.Equal(4, result.Words.Count);
    }
}
