import type { CategoryRow } from '@/db/schema';
import { categoryRepository } from '@/repositories/categoryRepository';
import type { TransactionType } from '@/types/domain';
import { categoryFormSchema, type CategoryFormValues } from '@/validation/category';

export const categoryService = {
  async list(options?: { userId?: string; type?: TransactionType; activeOnly?: boolean }) {
    return categoryRepository.list(options);
  },

  async create(userId: string, values: CategoryFormValues): Promise<CategoryRow> {
    const parsed = categoryFormSchema.parse(values);
    const existing = await categoryRepository.list({ userId, type: parsed.type });
    const duplicate = existing.some(
      (c) => c.name.toLowerCase() === parsed.name.toLowerCase(),
    );
    if (duplicate) {
      throw new Error(`A ${parsed.type.toLowerCase()} category named "${parsed.name}" already exists.`);
    }
    return categoryRepository.create({
      userId,
      name: parsed.name,
      type: parsed.type,
      icon: parsed.icon,
      color: parsed.color,
    });
  },

  async update(id: string, userId: string, values: CategoryFormValues): Promise<CategoryRow> {
    const parsed = categoryFormSchema.parse(values);
    const existing = await categoryRepository.list({ userId, type: parsed.type });
    const duplicate = existing.some(
      (c) => c.id !== id && c.name.toLowerCase() === parsed.name.toLowerCase(),
    );
    if (duplicate) {
      throw new Error(`Another ${parsed.type.toLowerCase()} category named "${parsed.name}" already exists.`);
    }
    const updated = await categoryRepository.update({
      id,
      name: parsed.name,
      icon: parsed.icon,
      color: parsed.color,
    });
    if (!updated) {
      throw new Error('Category not found.');
    }
    return updated;
  },

  async toggleActive(id: string, isActive: boolean): Promise<CategoryRow | null> {
    return categoryRepository.setActive(id, isActive);
  },

  async getTransactionCount(categoryId: string): Promise<number> {
    return categoryRepository.countTransactions(categoryId);
  },

  async deleteCategory(categoryId: string, reassignToCategoryId?: string): Promise<void> {
    const count = await categoryRepository.countTransactions(categoryId);
    if (count > 0) {
      if (!reassignToCategoryId || reassignToCategoryId === categoryId) {
        throw new Error(
          `This category has ${count} transaction(s). Select another category to reassign them before deleting.`,
        );
      }
      await categoryRepository.reassignAndSoftDelete(categoryId, reassignToCategoryId);
      return;
    }
    await categoryRepository.softDelete(categoryId);
  },
};
