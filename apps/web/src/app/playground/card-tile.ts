import { Component, input } from '@angular/core';

@Component({
  selector: 'app-card-tile',
  template: `<article class="card">
    <strong>{{ card()['name'] ?? 'Carta sem nome' }}</strong
    ><small>#{{ card()['id'] }} · {{ card()['zone'] }}</small
    ><span>{{ typeLabel() }}</span>
    @if (card()['tapped']) {
      <em>Virada</em>
    }
  </article>`,
  styles: [
    `
      .card {
        display: grid;
        gap: 4px;
        min-width: 140px;
        max-width: 230px;
        padding: 9px;
        background: #273747;
        border: 1px solid #718092;
        border-radius: 8px;
      }
      small,
      span {
        color: #c5d0db;
        overflow-wrap: anywhere;
      }
      em {
        color: #f2b878;
      }
    `,
  ],
})
export class CardTile {
  readonly card = input.required<Record<string, unknown>>();

  typeLabel(): string {
    const types = this.card()['card_types'];
    if (!types || typeof types !== 'object' || !('core_types' in types)) return '';
    return Array.isArray(types.core_types) ? types.core_types.join(', ') : '';
  }
}
