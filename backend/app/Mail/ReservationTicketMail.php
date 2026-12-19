<?php

namespace App\Mail;

use App\Models\Reservation;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ReservationTicketMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public Reservation $reservation,
        private readonly string $pdfPath,
    ) {
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Votre billet AgencyFlow - '.$this->reservation->code);
    }

    public function content(): Content
    {
        return new Content(view: 'emails.reservation-ticket');
    }

    public function attachments(): array
    {
        return [
            Attachment::fromPath($this->pdfPath)
                ->as('ticket-'.$this->reservation->code.'.pdf')
                ->withMime('application/pdf'),
        ];
    }
}
