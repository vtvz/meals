import type { Database } from '#lib/database.types.js';

type PublicSchema = Database['public'];
type FunctionReturns<Name extends keyof PublicSchema['Functions']> =
  PublicSchema['Functions'][Name]['Returns'];

export type Household = PublicSchema['Tables']['households']['Row'];
export type Category = PublicSchema['Views']['categories_with_counts']['Row'];
export type Dish = PublicSchema['Views']['dishes_with_stats']['Row'];
export type CookEvent = PublicSchema['Tables']['cook_events']['Row'];
export type SentInvite = PublicSchema['Tables']['household_invites']['Row'];
export type ReceivedInvite = FunctionReturns<'my_invites'>[number];
export type Member = FunctionReturns<'household_members_list'>[number];

// What a dish form edits.
export interface DishDraft {
  title: string;
  notes: string;
  categoryIds: string[];
}
