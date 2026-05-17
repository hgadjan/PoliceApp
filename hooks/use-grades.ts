"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { gradesApi } from "@/lib/api/grades";
import type { GradeInput } from "@/types/grade";

export function useGrades() { return useQuery({ queryKey: ["grades"], queryFn: gradesApi.list }); }
export function useCreateGrade() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (d: GradeInput) => gradesApi.create(d), onSuccess: () => qc.invalidateQueries({ queryKey: ["grades"] }) });
}
export function useUpdateGrade() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id, data }: { id: number; data: GradeInput }) => gradesApi.patch(id, data), onSuccess: () => qc.invalidateQueries({ queryKey: ["grades"] }) });
}
export function useDeleteGrade() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: number) => gradesApi.remove(id), onSuccess: () => qc.invalidateQueries({ queryKey: ["grades"] }) });
}
