<?php

namespace App\Controller;

use Endroid\QrCode\Builder\Builder;
use Endroid\QrCode\Encoding\Encoding;
use Endroid\QrCode\ErrorCorrectionLevel;
use Endroid\QrCode\Writer\PngWriter;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

class DemoController extends AbstractController
{
    private function stateFile(): string
    {
        return $this->getParameter('kernel.project_dir') . '/var/110pulse_demo.json';
    }

    #[Route('/demo/phone', name: 'demo_phone', methods: ['GET'])]
    public function phone(): Response
    {
        return $this->render('Demo/phone.html.twig');
    }

    #[Route('/demo/state', name: 'demo_state', methods: ['GET'])]
    public function state(Request $request): JsonResponse
    {
        $path = $this->stateFile();

        if (!is_file($path)) {
            return $this->json(['revision' => 0, 'published' => false]);
        }

        $state = json_decode((string) file_get_contents($path), true);

        if (!is_array($state)) {
            return $this->json(['revision' => 0, 'published' => false], Response::HTTP_INTERNAL_SERVER_ERROR);
        }

        if ((int) $request->query->get('since', -1) === (int) ($state['revision'] ?? 0)) {
            return $this->json(['revision' => $state['revision'], 'published' => true, 'unchanged' => true]);
        }

        return $this->json($state);
    }

    #[Route('/demo/publish', name: 'demo_publish', methods: ['POST'])]
    public function publish(Request $request): JsonResponse
    {
        $payload = json_decode($request->getContent(), true);

        if (!is_array($payload) || !isset($payload['image']) || !is_string($payload['image'])) {
            return $this->json(['error' => 'Image manquante ou format invalide.'], Response::HTTP_BAD_REQUEST);
        }

        if (strlen($payload['image']) > 1_500_000 ||
            !preg_match('/^data:image\/png;base64,([A-Za-z0-9+\/=]+)$/', $payload['image'], $matches)) {
            return $this->json(['error' => 'Image PNG invalide ou trop volumineuse.'], Response::HTTP_BAD_REQUEST);
        }

        $binary = base64_decode($matches[1], true);
        $imageInfo = $binary === false ? false : getimagesizefromstring($binary);

        if ($imageInfo === false || $imageInfo[0] > 200 || $imageInfo[1] > 200) {
            return $this->json(['error' => 'La grille doit être une image valide de 200 × 200 pixels maximum.'], Response::HTTP_BAD_REQUEST);
        }

        $path = $this->stateFile();
        $previous = is_file($path) ? json_decode((string) file_get_contents($path), true) : [];
        $revision = is_array($previous) ? (int) ($previous['revision'] ?? 0) + 1 : 1;

        $state = [
            'revision' => $revision,
            'published' => true,
            'image' => $payload['image'],
            'columns' => $imageInfo[0],
            'rows' => $imageInfo[1],
            'updatedAt' => (new \DateTimeImmutable())->format(DATE_ATOM),
        ];

        if (file_put_contents($path, json_encode($state, JSON_THROW_ON_ERROR), LOCK_EX) === false) {
            return $this->json(['error' => 'Impossible d’enregistrer la diffusion.'], Response::HTTP_INTERNAL_SERVER_ERROR);
        }

        return $this->json(['ok' => true, 'revision' => $revision]);
    }

    #[Route('/demo/qr', name: 'demo_qr', methods: ['GET'])]
    public function qr(Request $request): Response
    {
        $host = (string) $request->query->get('host', '');
        $port = (int) $request->query->get('port', 8000);

        if (filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) === false || $port < 1 || $port > 65535) {
            return new Response('Adresse IP ou port invalide.', Response::HTTP_BAD_REQUEST);
        }

        $url = sprintf('http://%s:%d/demo/phone', $host, $port);
        $result = (new Builder(
            writer: new SvgWriter(),
            data: $url,
            encoding: new Encoding('UTF-8'),
            errorCorrectionLevel: ErrorCorrectionLevel::Medium,
            size: 320,
            margin: 12,
        ))->build();

        return new Response($result->getString(), Response::HTTP_OK, [
            'Content-Type' => $result->getMimeType(),
            'Cache-Control' => 'no-store',
        ]);
    }
}
