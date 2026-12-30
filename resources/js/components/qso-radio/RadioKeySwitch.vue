<template>
    <div class="radio-keys" role="group" :aria-label="label">
        <div class="radio-label" aria-hidden="true" v-text="label" />
        <div class="radio-keys-row">
            <button
                v-for="option in options"
                :key="option"
                type="button"
                :aria-label="option"
                :aria-pressed="option === modelValue"
                @click="$emit('update:modelValue', option)"
                v-text="bandNumber(option)"
            />
        </div>
    </div>
</template>

<script>
import {bandNumber} from '../../support/qso-map/filters.mjs';

// A row of interlocking keys: pressing one releases the others.
export default {
    name: 'RadioKeySwitch',
    props: {
        modelValue: {type: String, required: true},
        options: {type: Array, required: true},
        label: {type: String, required: true},
    },
    emits: ['update:modelValue'],
    methods: {bandNumber},
};
</script>

<style>
.radio-keys {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
}

.radio-keys-row {
    display: flex;
    flex: 1;
    gap: 3px;
    padding: 3px;
    background: #000;
    border-radius: 4px;
    box-shadow: 0 1px 0 #ffffff26;
}

.radio-keys button {
    flex: 1 1 auto;
    min-width: 0;
    height: 38px;
    padding: 0 9px;
    font-size: 13px;
    font-weight: 700;
    color: #2b2414;
    background: linear-gradient(#fbf6e6, #e9e1c9 55%, #cfc6ab);
    border-radius: 2px;
    box-shadow: inset 0 1px 0 #fff, inset 0 -3px 0 #a89f84;
    cursor: pointer;
    touch-action: manipulation;
}

.radio-keys button[aria-pressed="true"] {
    color: #1a0d02;
    background: linear-gradient(#e08a3a, #ffb057);
    box-shadow: inset 0 3px 5px #0007;
}

.radio-keys button:focus-visible {
    outline: 2px solid #ffb057;
    outline-offset: 2px;
}
</style>
