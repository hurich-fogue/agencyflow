<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class PasswordResetNotification extends Notification
{
    public function __construct(private readonly string $token)
    {
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $frontendUrl = rtrim((string) config('app.frontend_url'), '/');
        $url = $frontendUrl.'/reset-password?token='.rawurlencode($this->token).'&email='.rawurlencode((string) $notifiable->email);

        return (new MailMessage)
            ->subject('Réinitialisation de votre mot de passe AgencyFlow')
            ->line('Vous recevez cet e-mail parce qu’une demande de réinitialisation a été faite.')
            ->action('Réinitialiser mon mot de passe', $url)
            ->line('Ce lien expire dans 60 minutes.')
            ->line('Si vous n’êtes pas à l’origine de cette demande, aucune autre action n’est requise.');
    }
}
