<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

abstract class TenantCrudController extends Controller
{
    abstract protected function modelClass(): string;

    abstract protected function rules(?int $id = null): array;

    protected function searchColumns(): array
    {
        return [];
    }

    protected function relations(): array
    {
        return [];
    }

    protected function baseQuery(): Builder
    {
        $model = $this->modelClass();

        return $model::query()->with($this->relations());
    }

    protected function beforePersist(array $data, ?int $id = null): array
    {
        return $data;
    }

    protected function canDelete(Model $model): bool
    {
        return true;
    }

    public function index(Request $request): JsonResponse
    {
        $query = $this->baseQuery();

        if (($search = trim((string) $request->query('search', ''))) !== '' && $this->searchColumns() !== []) {
            $query->where(function (Builder $builder) use ($search): void {
                foreach ($this->searchColumns() as $column) {
                    $builder->orWhere($column, 'like', '%'.addcslashes($search, '\\%_').'%');
                }
            });
        }

        return response()->json($query->latest()->paginate(min(max($request->integer('per_page', 15), 1), 100)));
    }

    public function show(int $id): JsonResponse
    {
        return response()->json($this->baseQuery()->findOrFail($id));
    }

    public function store(Request $request): JsonResponse
    {
        $model = $this->modelClass();
        $validated = $request->validate($this->rules());
        $record = DB::transaction(function () use ($model, $validated): Model {
            return $model::query()->create($this->beforePersist($validated));
        });

        return response()->json($record->load($this->relations()), 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate($this->rules($id));
        $record = DB::transaction(function () use ($id, $validated): Model {
            $record = $this->baseQuery()->lockForUpdate()->findOrFail($id);
            $record->update($this->beforePersist($validated, $id));

            return $record->fresh()->load($this->relations());
        });

        return response()->json($record);
    }

    public function destroy(int $id): JsonResponse
    {
        $record = $this->baseQuery()->findOrFail($id);

        if (! $this->canDelete($record)) {
            throw ValidationException::withMessages([
                'record' => 'Cet élément est utilisé et ne peut pas être supprimé.',
            ]);
        }

        $record->delete();

        return response()->json(['message' => 'Élément supprimé.']);
    }
}
