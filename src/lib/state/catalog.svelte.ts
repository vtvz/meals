import { supabase } from '#lib/supabase.js';
import type { Category, CookEvent, Dish, DishDraft } from '#lib/types.js';

// Never cooked first, then from the longest ago to the most recent.
function compareByLastCooked(a: Dish, b: Dish): number {
  if (a.last_cooked_on !== b.last_cooked_on) {
    if (a.last_cooked_on === null) {
      return -1;
    }
    if (b.last_cooked_on === null) {
      return 1;
    }
    // ISO dates compare correctly as strings
    return a.last_cooked_on < b.last_cooked_on ? -1 : 1;
  }
  return a.title.localeCompare(b.title, 'ru');
}

// Categories and dishes of the current household. The whole household is
// loaded at once (a personal cookbook is small) and filtered in the browser.
// Action methods return an error message, or null on success, and reload the data.
class CatalogState {
  householdId = $state<string | null>(null);
  categories = $state<Category[]>([]);
  dishes = $state<Dish[]>([]);
  // false until the current household's data has arrived; reloads keep it true,
  // so pages do not flicker after every action
  ready = $state(false);
  error = $state('');

  async load(householdId: string): Promise<void> {
    if (this.householdId !== householdId) {
      this.householdId = householdId;
      this.ready = false;
    }

    const [categoriesResult, dishesResult] = await Promise.all([
      supabase
        .from('categories_with_counts')
        .select('*')
        .eq('household_id', householdId)
        .order('sort_order')
        .order('name'),
      supabase.from('dishes_with_stats').select('*').eq('household_id', householdId)
    ]);

    // Another household was opened while this one was loading.
    if (this.householdId !== householdId) {
      return;
    }

    if (categoriesResult.error || dishesResult.error) {
      this.error = (categoriesResult.error ?? dishesResult.error)?.message ?? '';
      return;
    }
    this.categories = categoriesResult.data;
    this.dishes = dishesResult.data;
    this.error = '';
    this.ready = true;
  }

  async #reload(): Promise<void> {
    if (this.householdId) {
      await this.load(this.householdId);
    }
  }

  reset(): void {
    this.householdId = null;
    this.categories = [];
    this.dishes = [];
    this.ready = false;
    this.error = '';
  }

  category(categoryId: string): Category | undefined {
    return this.categories.find((category) => category.id === categoryId);
  }

  dish(dishId: string): Dish | undefined {
    return this.dishes.find((dish) => dish.id === dishId);
  }

  // Dishes of a category, sorted for cooking: paused ones are listed separately.
  dishesIn(categoryId: string, paused: boolean): Dish[] {
    return this.dishes
      .filter((dish) => (dish.category_ids ?? []).includes(categoryId))
      .filter((dish) => (dish.paused_at !== null) === paused)
      .sort(compareByLastCooked);
  }

  // ---- categories ----

  async addCategory(name: string): Promise<string | null> {
    if (!this.householdId) {
      return 'Семья не выбрана';
    }
    const lastSortOrder = this.categories.at(-1)?.sort_order ?? 0;
    const { error } = await supabase.from('categories').insert({
      household_id: this.householdId,
      name: name.trim(),
      sort_order: lastSortOrder + 10
    });
    if (error) {
      return error.code === '23505' ? 'Такая категория уже есть' : error.message;
    }
    await this.#reload();
    return null;
  }

  async renameCategory(categoryId: string, name: string): Promise<string | null> {
    const { error } = await supabase
      .from('categories')
      .update({ name: name.trim() })
      .eq('id', categoryId);
    if (error) {
      return error.code === '23505' ? 'Такая категория уже есть' : error.message;
    }
    await this.#reload();
    return null;
  }

  async deleteCategory(categoryId: string): Promise<string | null> {
    const { error } = await supabase.from('categories').delete().eq('id', categoryId);
    if (error) {
      // 23503: foreign_key_violation, the category still has dishes
      return error.code === '23503' ? 'В категории есть блюда' : error.message;
    }
    await this.#reload();
    return null;
  }

  // Swap the category with its neighbour above (-1) or below (+1).
  async moveCategory(categoryId: string, direction: -1 | 1): Promise<string | null> {
    const index = this.categories.findIndex((category) => category.id === categoryId);
    const category = this.categories[index];
    const neighbour = this.categories[index + direction];
    if (!category || !neighbour) {
      return null;
    }

    // Equal sort orders would not swap anything, so fall back to positions.
    let categoryOrder = neighbour.sort_order;
    let neighbourOrder = category.sort_order;
    if (categoryOrder === neighbourOrder) {
      categoryOrder = (index + direction) * 10;
      neighbourOrder = index * 10;
    }

    const results = await Promise.all([
      supabase.from('categories').update({ sort_order: categoryOrder }).eq('id', category.id),
      supabase.from('categories').update({ sort_order: neighbourOrder }).eq('id', neighbour.id)
    ]);
    const failed = results.find((result) => result.error);
    await this.#reload();
    return failed?.error?.message ?? null;
  }

  // ---- dishes ----

  // Creates the dish when dishId is omitted. Returns the dish id, or an error.
  async saveDish(
    draft: DishDraft,
    dishId?: string
  ): Promise<{ dishId: string; error: null } | { dishId: null; error: string }> {
    if (!this.householdId) {
      return { dishId: null, error: 'Семья не выбрана' };
    }
    if (draft.categoryIds.length === 0) {
      return { dishId: null, error: 'Выберите хотя бы одну категорию' };
    }

    const { data, error } = await supabase.rpc('save_dish', {
      target_household_id: this.householdId,
      dish_title: draft.title.trim(),
      dish_notes: draft.notes,
      dish_category_ids: draft.categoryIds,
      target_dish_id: dishId
    });
    if (error) {
      return { dishId: null, error: error.message };
    }
    await this.#reload();
    return { dishId: data, error: null };
  }

  async setPaused(dishId: string, paused: boolean): Promise<string | null> {
    const { error } = await supabase
      .from('dishes')
      .update({ paused_at: paused ? new Date().toISOString() : null })
      .eq('id', dishId);
    if (error) {
      return error.message;
    }
    await this.#reload();
    return null;
  }

  async deleteDish(dishId: string): Promise<string | null> {
    const { error } = await supabase.from('dishes').delete().eq('id', dishId);
    if (error) {
      return error.message;
    }
    await this.#reload();
    return null;
  }

  // ---- cooking history ----

  async markCooked(dishId: string, cookedOn: string): Promise<string | null> {
    const { error } = await supabase
      .from('cook_events')
      .insert({ dish_id: dishId, cooked_on: cookedOn });
    if (error) {
      return error.message;
    }
    await this.#reload();
    return null;
  }

  async history(dishId: string): Promise<{ events: CookEvent[]; error: string | null }> {
    const { data, error } = await supabase
      .from('cook_events')
      .select('*')
      .eq('dish_id', dishId)
      .order('cooked_on', { ascending: false })
      .order('created_at', { ascending: false });
    if (error) {
      return { events: [], error: error.message };
    }
    return { events: data, error: null };
  }

  async deleteCookEvent(eventId: string): Promise<string | null> {
    const { error } = await supabase.from('cook_events').delete().eq('id', eventId);
    if (error) {
      return error.message;
    }
    await this.#reload();
    return null;
  }
}

export const catalog = new CatalogState();
