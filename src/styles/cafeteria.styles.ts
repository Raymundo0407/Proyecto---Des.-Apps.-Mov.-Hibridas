
import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFF8F0',
  },

  // ENCABEZADO
  header: {
    backgroundColor: '#302219',
    paddingHorizontal: 22,
    paddingVertical: 17,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  brand: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: '900',
    letterSpacing: 0.4,
  },

  headerSubtitle: {
    color: '#FFC078',
    fontSize: 9,
    letterSpacing: 1.5,
    marginTop: 4,
    fontWeight: '800',
  },

  refreshButton: {
    backgroundColor: '#513A2A',
    padding: 11,
    borderRadius: 13,
  },

  scroll: {
    flex: 1,
  },

  content: {
    padding: 19,
    paddingBottom: 30,
    maxWidth: 850,
    width: '100%',
    alignSelf: 'center',
  },

  // BIENVENIDA
  welcome: {
    backgroundColor: '#E87522',
    borderRadius: 21,
    padding: 21,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 17,
    elevation: 4,
  },

  welcomeTextContainer: {
    flex: 1,
    paddingRight: 10,
  },

  greeting: {
    color: '#FFF0DF',
    fontSize: 14,
    fontWeight: '600',
  },

  userName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    marginTop: 4,
  },

  welcomeSubtitle: {
    color: '#FFE0C4',
    fontSize: 11,
    marginTop: 7,
  },

  avatar: {
    width: 55,
    height: 55,
    backgroundColor: '#D65E13',
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // TEXTOS
  muted: {
    color: '#817264',
    fontSize: 13,
    marginTop: 5,
  },

  mutedSmall: {
    color: '#928374',
    fontSize: 11,
    marginTop: 4,
  },

  // ESTADO DE TIENDA
  statusCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 17,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F4E4D3',
    elevation: 2,
  },

  statusIcon: {
    backgroundColor: '#FFF0DF',
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  statusInfo: {
    flex: 1,
  },

  cardTitle: {
    color: '#38291E',
    fontSize: 13,
    fontWeight: '900',
  },

  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
    gap: 5,
  },

  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 5,
  },

  statusText: {
    fontWeight: '900',
    fontSize: 11,
  },

  // BOTÓN ABRIR / CERRAR
  storeToggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 16,
    borderRadius: 15,
    marginBottom: 25,
    elevation: 3,
  },

  storeCloseButton: {
    backgroundColor: '#DF4938',
  },

  storeOpenButton: {
    backgroundColor: '#159653',
  },

  storeToggleText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },

  disabledButton: {
    opacity: 0.55,
  },

  // SECCIONES
  sectionHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 13,
    marginTop: 4,
  },

  sectionTitle: {
    color: '#38291E',
    fontSize: 18,
    fontWeight: '900',
  },

  // ESTADÍSTICAS
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },

  statCard: {
    backgroundColor: '#FFFFFF',
    flex: 1,
    padding: 15,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#F2E5D7',
    elevation: 2,
  },

  statIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },

  orangeIcon: {
    backgroundColor: '#FFF0DF',
  },

  greenIcon: {
    backgroundColor: '#E5F5EB',
  },

  statNumber: {
    color: '#38291E',
    fontSize: 27,
    fontWeight: '900',
  },

  statLabel: {
    color: '#817264',
    fontSize: 11,
    marginTop: 4,
  },

  // ACCESOS RÁPIDOS
  quickCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 11,
    borderWidth: 1,
    borderColor: '#F2E5D7',
  },

  quickIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },

  quickInfo: {
    flex: 1,
  },

  quickTitle: {
    color: '#38291E',
    fontSize: 13,
    fontWeight: '900',
  },

  // ENCABEZADO DE PÁGINAS
  pageHeading: {
    marginBottom: 21,
    marginTop: 8,
  },

  pageTitle: {
    color: '#38291E',
    fontSize: 28,
    fontWeight: '900',
  },

  // PRODUCTOS
  productCount: {
    backgroundColor: '#FFEBD6',
    padding: 14,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 15,
  },

  productCountText: {
    color: '#A64F12',
    fontWeight: '900',
    fontSize: 13,
  },

  productCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 17,
    padding: 11,
    flexDirection: 'row',
    gap: 13,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F2E5D7',
    elevation: 2,
  },

  productImage: {
    width: 93,
    height: 93,
    borderRadius: 13,
    backgroundColor: '#F4EBDD',
  },

  imagePlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },

  productInfo: {
    flex: 1,
    justifyContent: 'center',
  },

  productName: {
    color: '#38291E',
    fontSize: 15,
    fontWeight: '900',
  },

  productPrice: {
    color: '#E87522',
    fontWeight: '900',
    fontSize: 18,
    marginTop: 7,
  },

  // PEDIDOS - RESUMEN
  orderSummary: {
    backgroundColor: '#FFFFFF',
    borderRadius: 17,
    padding: 15,
    marginBottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderWidth: 1,
    borderColor: '#F2E5D7',
    elevation: 2,
  },

  orderSummaryItem: {
    alignItems: 'center',
    flex: 1,
  },

  orderSummaryNumber: {
    fontSize: 26,
    fontWeight: '900',
    color: '#E87522',
  },

  orderSummaryLabel: {
    fontSize: 11,
    color: '#746353',
    fontWeight: '800',
    marginTop: 4,
  },

  refreshOrdersButton: {
    backgroundColor: '#E87522',
    padding: 14,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 19,
    elevation: 2,
  },

  refreshOrdersText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },

  orderSectionTitle: {
    color: '#38291E',
    fontSize: 18,
    fontWeight: '900',
    marginTop: 14,
    marginBottom: 12,
  },

  ordersLoading: {
    marginTop: 35,
  },

  // TARJETAS DE PEDIDOS
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#F0E2D3',
    elevation: 2,
  },

  orderTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },

  orderNumber: {
    fontSize: 17,
    fontWeight: '900',
    color: '#38291E',
  },

  orderBadge: {
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },

  orderBadgeText: {
    fontSize: 10,
    fontWeight: '900',
  },

  orderCustomer: {
    fontSize: 15,
    fontWeight: '900',
    color: '#4B3829',
  },

  orderDate: {
    fontSize: 11,
    color: '#938373',
    marginTop: 5,
  },

  orderDivider: {
    height: 1,
    backgroundColor: '#F0E7DE',
    marginVertical: 13,
  },

  orderProduct: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 11,
  },

  orderProductInfo: {
    flex: 1,
  },

  orderProductName: {
    fontSize: 13,
    color: '#3E342B',
    fontWeight: '900',
  },

  orderProductDetail: {
    color: '#938778',
    fontSize: 11,
    marginTop: 3,
  },

  orderSubtotal: {
    color: '#5D4936',
    fontSize: 13,
    fontWeight: '900',
  },

  orderTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F0E8DE',
    paddingTop: 13,
    marginTop: 3,
  },

  orderTotalLabel: {
    fontSize: 14,
    color: '#4B3B2D',
    fontWeight: '900',
  },

  orderTotal: {
    fontSize: 20,
    color: '#E87522',
    fontWeight: '900',
  },

  orderPayment: {
    color: '#887F73',
    fontSize: 11,
    marginTop: 8,
  },

  // ACCIONES DE PEDIDOS
  orderActions: {
    flexDirection: 'row',
    gap: 9,
    marginTop: 15,
  },

  readyButton: {
    flex: 1,
    backgroundColor: '#159653',
    padding: 12,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },

  cancelButton: {
    flex: 1,
    backgroundColor: '#D9433A',
    padding: 12,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },

  orderActionText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },

  readyNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#E5F5EB',
    padding: 12,
    borderRadius: 11,
    marginTop: 14,
  },

  readyNoticeText: {
    color: '#159653',
    fontSize: 12,
    fontWeight: '900',
  },

  completedNotice: {
    color: '#3977B8',
    fontWeight: '900',
    marginTop: 13,
  },

  cancelledNotice: {
    color: '#C2413B',
    fontWeight: '900',
    marginTop: 13,
  },

  // ESTADOS VACÍOS
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 19,
    padding: 28,
    alignItems: 'center',
    marginTop: 15,
    borderWidth: 1,
    borderColor: '#F2E5D7',
  },

  emptyTitle: {
    color: '#38291E',
    fontSize: 17,
    fontWeight: '900',
    marginTop: 13,
    marginBottom: 7,
    textAlign: 'center',
  },

  mutedCenter: {
    color: '#817264',
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 20,
  },

  // CERRAR SESIÓN
  logoutButton: {
    marginTop: 20,
    backgroundColor: '#FDEBE8',
    padding: 16,
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 9,
  },

  logoutText: {
    color: '#D9433A',
    fontWeight: '900',
    fontSize: 14,
  },

  // CARGANDO
  loading: {
    minHeight: 300,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },

  // NAVEGACIÓN INFERIOR
  bottomBar: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F0E2D3',
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 11,
    paddingBottom: 8,
    elevation: 10,
  },

  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },

  tabLabel: {
    color: '#938778',
    fontSize: 10,
    fontWeight: '700',
  },

  tabLabelActive: {
    color: '#E87522',
    fontWeight: '900',
  },
});
