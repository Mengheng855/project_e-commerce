<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Mail\Transport\ArrayTransport;
use Illuminate\Mail\Transport\ResendTransport;
use Illuminate\Support\Facades\Mail;
use Resend\Client;
use Resend\Contracts\Transporter;
use Resend\ValueObjects\Transporter\BaseUri;
use Resend\ValueObjects\Transporter\Headers;
use Resend\ValueObjects\Transporter\Payload;
use Tests\TestCase;

class ResendMailTest extends TestCase
{
    use RefreshDatabase;

    public function test_resend_delivers_verification_and_reset_messages_to_the_customer(): void
    {
        config([
            'app.frontend_url' => 'https://demo.example.test',
            'mail.default' => 'resend',
            'mail.require_resend_receipt' => true,
            'logging.channels.mail_receipts' => config('logging.channels.null'),
            'mail.from.address' => 'noreply@example.test',
            'services.resend.key' => 'test-only',
        ]);

        $mailer = Mail::mailer();
        $this->assertInstanceOf(ResendTransport::class, $mailer->getSymfonyTransport());

        // Keep Laravel's mail rendering and the SDK's request serialization, without network access.
        $messages = [];
        $http = $this->createMock(Transporter::class);
        $http->expects($this->exactly(2))->method('request')->willReturnCallback(
            function (Payload $payload) use (&$messages): array {
                $request = $payload->toRequest(BaseUri::from('example.test'), new Headers([]));
                $this->assertSame('/emails', $request->getUri()->getPath());
                $messages[] = json_decode((string) $request->getBody(), true, flags: JSON_THROW_ON_ERROR);

                return ['id' => 'test-message'];
            }
        );
        $mailer->setSymfonyTransport(new ResendTransport(new Client($http)));

        $email = 'customer@example.test';
        $this->postJson('/api/v1/auth/register', [
            'username' => 'demo_customer',
            'email' => $email,
            'password' => 'password',
            'password_confirmation' => 'password',
        ])->assertCreated()->assertJsonPath('data.requires_email_verification', true);

        $this->assertSame(1, preg_match('/\b\d{6}\b/', $messages[0]['text'], $matches));
        $this->assertStringContainsString($matches[0], $messages[0]['html']);
        $this->postJson('/api/v1/auth/verify-email', ['email' => $email, 'otp' => $matches[0]])
            ->assertOk()->assertJsonStructure(['data' => ['token']]);

        $this->postJson('/api/v1/auth/forgot-password', ['email' => $email])->assertOk();
        foreach ($messages as $message) {
            $this->assertSame([$email], $message['to']);
            $this->assertStringContainsString('noreply@example.test', $message['from']);
        }
        $this->assertStringContainsString('https://demo.example.test/reset-password?', $messages[1]['text']);
        $this->assertStringContainsString('https://demo.example.test/reset-password?', $messages[1]['html']);
    }

    public function test_render_rejects_the_in_memory_mailer_instead_of_reporting_success(): void
    {
        config(['mail.require_resend_receipt' => true, 'mail.default' => 'array']);

        $this->postJson('/api/v1/auth/register', [
            'username' => 'pending_customer',
            'email' => 'pending@example.test',
            'password' => 'password',
            'password_confirmation' => 'password',
        ])->assertStatus(503)->assertJsonMissingPath('data.requires_email_verification');
    }

    public function test_render_requires_a_provider_receipt_on_resend(): void
    {
        config([
            'mail.require_resend_receipt' => true,
            'mail.default' => 'resend',
            'services.resend.key' => 'test-only',
        ]);
        Mail::mailer()->setSymfonyTransport(new ArrayTransport);
        $user = User::factory()->unverified()->create();

        $this->postJson('/api/v1/auth/email-verification/resend', ['email' => $user->email])
            ->assertStatus(503)->assertJsonPath('message', 'Email could not be sent. Please try again in a few minutes.');
    }

    public function test_render_reports_an_unavailable_transport_without_exposing_the_error(): void
    {
        config([
            'mail.require_resend_receipt' => true,
            'mail.default' => 'resend',
            'services.resend.key' => 'test-only',
        ]);
        $http = $this->createMock(Transporter::class);
        $http->expects($this->once())->method('request')
            ->willThrowException(new \RuntimeException('Private error details'));
        Mail::mailer()->setSymfonyTransport(new ResendTransport(new Client($http)));
        $user = User::factory()->unverified()->create();

        $this->postJson('/api/v1/auth/email-verification/resend', ['email' => $user->email])
            ->assertStatus(503)->assertDontSee('Private error details');
    }
}
