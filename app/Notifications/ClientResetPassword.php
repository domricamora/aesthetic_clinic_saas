<?php

namespace App\Notifications;

use Illuminate\Auth\Notifications\ResetPassword;

/** The portal's reset link: the same mail as staff get, pointing at /my/reset-password. */
class ClientResetPassword extends ResetPassword
{
    protected function resetUrl($notifiable): string
    {
        return route('portal.password.reset', ['token' => $this->token, 'email' => $notifiable->getEmailForPasswordReset()]);
    }
}
