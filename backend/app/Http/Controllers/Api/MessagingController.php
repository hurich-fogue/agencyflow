<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class MessagingController extends Controller
{
    public function staff(Request $request): JsonResponse
    {
        $staff = User::query()
            ->where('agency_id', $request->user()->agency_id)
            ->where('is_active', true)
            ->where('id', '!=', $request->user()->id)
            ->with('role:id,name,slug')
            ->when($request->filled('search'), function ($query) use ($request): void {
                $search = '%'.$request->string('search')->trim().'%';
                $query->where(function ($query) use ($search): void {
                    $query->where('name', 'like', $search)->orWhere('email', 'like', $search);
                });
            })
            ->orderBy('name')
            ->paginate(min(max($request->integer('per_page', 50), 1), 100));

        return response()->json($staff);
    }

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $conversations = Conversation::query()
            ->where(function ($query) use ($user): void {
                $query->where('user_one_id', $user->id)->orWhere('user_two_id', $user->id);
            })
            ->with([
                'userOne:id,name,email',
                'userTwo:id,name,email',
                'latestMessage:id,conversation_id,sender_id,body,created_at',
            ])
            ->withCount(['messages as unread_count' => fn ($query) => $query
                ->where('recipient_id', $user->id)
                ->whereNull('read_at')])
            ->orderByDesc('updated_at')
            ->paginate(min(max($request->integer('per_page', 50), 1), 100));

        $conversations->getCollection()->transform(function (Conversation $conversation) use ($user): array {
            $contact = $conversation->user_one_id === $user->id
                ? $conversation->userTwo
                : $conversation->userOne;

            return [
                'id' => $conversation->id,
                'contact' => $contact->only(['id', 'name', 'email']),
                'last_message' => $conversation->latestMessage?->only(['id', 'sender_id', 'body', 'created_at']),
                'unread_count' => (int) $conversation->unread_count,
                'updated_at' => $conversation->updated_at,
            ];
        });

        return response()->json($conversations);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'recipient_id' => ['required', 'integer'],
        ]);
        $user = $request->user();

        if ((int) $validated['recipient_id'] === (int) $user->id) {
            return response()->json(['message' => 'Vous ne pouvez pas démarrer une conversation avec vous-même.'], 422);
        }

        $recipient = User::query()
            ->where('agency_id', $user->agency_id)
            ->where('is_active', true)
            ->findOrFail($validated['recipient_id']);

        $conversation = DB::transaction(function () use ($user, $recipient): Conversation {
            $ids = [(int) $user->id, (int) $recipient->id];
            sort($ids);

            return Conversation::query()->firstOrCreate([
                'user_one_id' => $ids[0],
                'user_two_id' => $ids[1],
            ]);
        });

        return response()->json([
            'id' => $conversation->id,
            'contact' => $recipient->only(['id', 'name', 'email']),
            'last_message' => null,
            'unread_count' => 0,
            'updated_at' => $conversation->updated_at,
        ], 201);
    }

    public function messages(Request $request, string $id): JsonResponse
    {
        $conversation = $this->conversationForUser($id, $request->user());
        $messages = Message::query()
            ->where('conversation_id', $conversation->id)
            ->with('sender:id,name')
            ->latest()
            ->paginate(min(max($request->integer('per_page', 50), 1), 100));
        $messages->setCollection($messages->getCollection()->reverse()->values());

        return response()->json($messages);
    }

    public function markRead(Request $request, string $id): JsonResponse
    {
        $conversation = $this->conversationForUser($id, $request->user());
        $updated = Message::query()
            ->where('conversation_id', $conversation->id)
            ->where('recipient_id', $request->user()->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->json(['updated' => $updated]);
    }

    public function send(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'body' => ['required', 'string', 'max:5000'],
        ]);
        $user = $request->user();
        $conversation = $this->conversationForUser($id, $user);
        $recipientId = $conversation->user_one_id === $user->id
            ? $conversation->user_two_id
            : $conversation->user_one_id;

        $message = DB::transaction(function () use ($conversation, $user, $recipientId, $validated): Message {
            $message = Message::query()->create([
                'conversation_id' => $conversation->id,
                'sender_id' => $user->id,
                'recipient_id' => $recipientId,
                'body' => trim($validated['body']),
            ]);
            $conversation->touch();

            return $message;
        });

        return response()->json($message->load('sender:id,name'), 201);
    }

    private function conversationForUser(string $id, User $user): Conversation
    {
        return Conversation::query()
            ->whereKey($id)
            ->where(function ($query) use ($user): void {
                $query->where('user_one_id', $user->id)->orWhere('user_two_id', $user->id);
            })
            ->firstOrFail();
    }
}
