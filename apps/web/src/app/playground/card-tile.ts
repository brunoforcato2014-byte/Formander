import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-card-tile',
  template: `<button
    type="button"
    class="card"
    [class.tapped]="card()['tapped']"
    [class.selected]="selected()"
    (click)="choose.emit()"
  >
    <strong>{{ card()['name'] ?? 'Carta sem nome' }}</strong
    ><span>{{ typeLabel() }}</span>
    <small>#{{ card()['id'] }} · {{ card()['zone'] }}</small>
    @if (card()['tapped']) {
      <em>Virada</em>
    }
  </button>`,
  styles: [
    `
      .card {
        display: grid;
        align-content: space-between;
        gap: 8px;
        width: 128px;
        min-height: 172px;
        padding: 12px;
        text-align: left;
        color: #f6f0e7;
        background: linear-gradient(160deg, #3a302d, #1d292f 65%);
        border: 2px solid #9b7158;
        border-radius: 8px;
        cursor: pointer;
      }
      .card.selected {
        outline: 3px solid #e6b780;
      }
      .card.tapped {
        transform: rotate(4deg);
      }
      .card:hover {
        border-color: #e6b780;
      }
      strong {
        line-height: 1.2;
      }
      small {
        font-size: 0.72rem;
      }
      span {
        border-top: 1px solid #647078;
        padding-top: 6px;
      }
      @media (max-width: 700px) {
        .card {
          width: 112px;
          min-height: 151px;
        }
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
  readonly selected = input(false);
  readonly choose = output<void>();

  typeLabel(): string {
    const types = this.card()['card_types'];
    if (!types || typeof types !== 'object' || !('core_types' in types)) return '';
    return Array.isArray(types.core_types) ? types.core_types.join(', ') : '';
  }
}
