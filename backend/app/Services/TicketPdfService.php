<?php

namespace App\Services;

use App\Models\Reservation;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use RuntimeException;
use Symfony\Component\Process\Process;

class TicketPdfService
{
    public function generate(Reservation $reservation): string
    {
        $reservation->loadMissing(['agency', 'trip', 'customer', 'parcel', 'tickets']);
        $workDir = storage_path('app/tickets/'.Str::uuid());
        $profileDir = storage_path('app/tickets-profiles/'.Str::uuid());
        File::ensureDirectoryExists($workDir);
        File::ensureDirectoryExists($profileDir);

        $htmlPath = $workDir.'/ticket.html';
        $pdfPath = $workDir.'/ticket.pdf';
        $qrPath = $workDir.'/ticket-qr.png';
        $seat = $reservation->seat_number ?: (string) $reservation->seat_count;
        $parcel = $reservation->parcel;
        $qrPayload = implode("\n", [
            'Réservation: '.$reservation->code,
            'Siège: '.$seat,
            'Client: '.$reservation->customer->name,
            'Colis: '.($parcel ? $parcel->tracking_number : 'Aucun'),
        ]);

        $qrProcess = new Process([
            'qrencode',
            '-o', $qrPath,
            '-s', '8',
            '-l', 'M',
            '-m', '2',
            $qrPayload,
        ]);
        $qrProcess->setTimeout(20);
        $qrProcess->run();

        if (! $qrProcess->isSuccessful() || ! is_file($qrPath)) {
            throw new RuntimeException('Impossible de générer le QR code du billet.');
        }

        $qrDataUri = 'data:image/png;base64,'.base64_encode(File::get($qrPath));
        File::put($htmlPath, view('tickets.reservation', [
            'reservation' => $reservation,
            'qrDataUri' => $qrDataUri,
        ])->render());

        $process = new Process([
            'libreoffice',
            '--headless',
            '-env:UserInstallation=file://'.$profileDir,
            '--convert-to',
            'pdf',
            '--outdir',
            $workDir,
            $htmlPath,
        ]);
        $process->setTimeout(60);
        $process->run();

        if (! $process->isSuccessful() || ! is_file($pdfPath)) {
            File::deleteDirectory($profileDir);
            $detail = trim($process->getErrorOutput().' '.$process->getOutput());
            throw new RuntimeException('Impossible de générer le billet PDF.'.($detail !== '' ? ' '.$detail : ''));
        }

        File::deleteDirectory($profileDir);
        return $pdfPath;
    }

    public function remove(string $pdfPath): void
    {
        $workDir = dirname($pdfPath);
        File::deleteDirectory($workDir);
    }
}
