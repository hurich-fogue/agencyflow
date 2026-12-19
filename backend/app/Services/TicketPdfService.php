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
        $reservation->loadMissing(['agency', 'trip', 'customer', 'tickets']);
        $workDir = storage_path('app/tickets/'.Str::uuid());
        $profileDir = storage_path('app/tickets-profiles/'.Str::uuid());
        File::ensureDirectoryExists($workDir);
        File::ensureDirectoryExists($profileDir);

        $htmlPath = $workDir.'/ticket.html';
        $pdfPath = $workDir.'/ticket.pdf';
        File::put($htmlPath, view('tickets.reservation', ['reservation' => $reservation])->render());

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
