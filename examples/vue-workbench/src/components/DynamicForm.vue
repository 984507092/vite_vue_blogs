<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { validateSchema, validateValues } from '../domain/forms'
import type { Field, FormValues } from '../domain/forms'
const props = defineProps<{ fields: Field[] }>()
const emit = defineEmits<{ submit: [values: FormValues] }>()
const values = reactive<FormValues>({})
const errors = ref<Record<string, string>>({})
watch(() => props.fields.map(field => field.id), ids => {
  for (const key of Object.keys(values)) if (!ids.includes(key)) delete values[key]
})
function submit() {
  const schemaErrors = validateSchema(props.fields)
  if (schemaErrors.length) { errors.value = { _schema: schemaErrors.join(' ') }; return }
  errors.value = validateValues(props.fields, values)
  if (Object.keys(errors.value).length === 0) emit('submit', { ...values })
}
</script>
<template>
  <form novalidate @submit.prevent="submit">
    <p v-if="errors._schema" role="alert" class="error">{{ errors._schema }}</p>
    <div v-for="field in fields" :key="field.id" class="field">
      <label :for="`field-${field.id}`">{{ field.label }}<span v-if="field.required"> *</span></label>
      <select v-if="field.type === 'select'" :id="`field-${field.id}`" v-model="values[field.id]" :aria-describedby="errors[field.id] ? `error-${field.id}` : undefined"><option value="">请选择</option><option v-for="option in field.options" :key="option" :value="option">{{ option }}</option></select>
      <input v-else :id="`field-${field.id}`" v-model="values[field.id]" :type="field.type" :aria-invalid="Boolean(errors[field.id])" :aria-describedby="errors[field.id] ? `error-${field.id}` : undefined" />
      <p v-if="errors[field.id]" :id="`error-${field.id}`" role="alert" class="error">{{ errors[field.id] }}</p>
    </div>
    <button type="submit">校验并提交预览</button>
  </form>
</template>
