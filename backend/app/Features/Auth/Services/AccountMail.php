<?php

namespace App\Features\Auth\Services;

use Closure;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;

class AccountMail
{
    public static function send(array $views, array $data, Closure $configure): void
    {
        if (! config('mail.require_resend_receipt')) {
            Mail::send($views, $data, $configure);

            return;
        }

        // On Render, a test or log transport must never count as a successful send.
        $unavailable = 'Email could not be sent. Please try again in a few minutes.';
        if (config('mail.default') !== 'resend' || blank(config('services.resend.key'))) {
            Log::error('Account email unavailable: Resend is not configured.');
            abort(503, $unavailable);
        }

        try {
            $sent = Mail::mailer('resend')->send($views, $data, $configure);
        } catch (TransportExceptionInterface $exception) {
            // Transport errors can include the recipient or request payload.
            Log::error('Account email transport failed.', ['code' => $exception->getCode()]);
            abort(503, $unavailable);
        }

        $receipt = $sent?->getOriginalMessage()->getHeaders()->get('X-Resend-Email-ID');
        if (blank($receipt?->getBodyAsString())) {
            Log::error('Account email missing Resend receipt.');
            abort(503, $unavailable);
        }

        Log::channel('mail_receipts')->info('Resend accepted account email.', [
            'message_id' => $receipt->getBodyAsString(),
        ]);
    }
}
