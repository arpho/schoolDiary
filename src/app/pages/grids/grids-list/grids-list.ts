import { Component, computed, OnInit, signal, inject, ChangeDetectionStrategy } from '@angular/core';

import {
  FormsModule
} from '@angular/forms';
import {
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonGrid,
  IonRow,
  IonCol,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonButton,
  IonIcon,
  IonItem,
  IonBackButton
} from '@ionic/angular/standalone';
import {
  Grids
} from 'src/app/shared/models/grids';
import {
  GridsService
} from 'src/app/shared/services/grids/grids.service';
import {
  addIcons
} from 'ionicons';
import {
  add,
  share,
  close,
  create,
  trash
} from 'ionicons/icons';
import {
  ModalController
} from '@ionic/angular/standalone';
import {
  GridsdialogPage
} from '../gridsdialog/gridsdialog';
import { Router } from '@angular/router';


/**
 * Pagina che visualizza l'elenco delle griglie di valutazione disponibili.
 * Permette di creare nuove griglie, modificarle, condividerle o eliminarle.
 */
@Component({
  selector: 'app-grids-list',
  templateUrl: './grids-list.html',
  styleUrls: ['./grids-list.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    FormsModule,
    IonGrid,
    IonRow,
    IonCol,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonButton,
    IonIcon,
    IonItem,
    IonBackButton
]
})
export class GridsListComponent implements OnInit {


  go2GridDialog = async (gridKey: string) => {
    console.log("go2GridDialog", gridKey);
    this.router.navigate(['gridsdialog'], { state: { gridKey: gridKey } });
  };
  showList = computed(() => this.gridsList().length > 0);

  gridsList = signal<Grids[]>([]);

  constructor(private modalController: ModalController,
    private router: Router,
    private service: GridsService
  ) {
    addIcons({ add, share, close, trash, create });
  }

  ngOnInit(): void {
    const cb = (grids: Grids[]) => {
      this.gridsList.set(grids);
    };
    this.service.getGridsOnRealtime(cb);
  }
}
