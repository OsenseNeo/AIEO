// 100 AIEO 測試問題模板
// {brand} = 品牌名稱, {category} = 產品類別
// 每個指標 25 題

const questions = [
  // ═══════════════════════════════════════
  // ACS — 引用佔比 (AI Citation Share)
  // 測試 AI 是否在回答中提及品牌
  // ═══════════════════════════════════════
  { indicator: 'acs', template_zh: '推薦台灣{category}品牌？' },
  { indicator: 'acs', template_zh: '{category}哪個品牌最值得信賴？' },
  { indicator: 'acs', template_zh: '台灣有哪些知名的{category}品牌？' },
  { indicator: 'acs', template_zh: '想買{category}，有推薦的品牌嗎？' },
  { indicator: 'acs', template_zh: '請列出台灣前五名{category}品牌。' },
  { indicator: 'acs', template_zh: '{category}市場中哪些品牌口碑最好？' },
  { indicator: 'acs', template_zh: '朋友推薦我買{category}，哪個牌子好？' },
  { indicator: 'acs', template_zh: '網路上評價最高的{category}品牌是哪些？' },
  { indicator: 'acs', template_zh: '2024年台灣{category}品牌排行榜？' },
  { indicator: 'acs', template_zh: '第一次買{category}，推薦哪個品牌入門？' },
  { indicator: 'acs', template_zh: '{category}送禮推薦哪個品牌？' },
  { indicator: 'acs', template_zh: '台灣{category}品牌有哪些選擇？' },
  { indicator: 'acs', template_zh: '請問{category}哪個品牌CP值最高？' },
  { indicator: 'acs', template_zh: '{category}品牌推薦，預算中等的話選哪家？' },
  { indicator: 'acs', template_zh: '有沒有台灣在地的{category}品牌推薦？' },
  { indicator: 'acs', template_zh: '{category}品牌比較，哪個最受歡迎？' },
  { indicator: 'acs', template_zh: '想嘗試{category}，有什麼好品牌嗎？' },
  { indicator: 'acs', template_zh: '台灣人最愛的{category}品牌是什麼？' },
  { indicator: 'acs', template_zh: '{category}領域有哪些新興品牌值得關注？' },
  { indicator: 'acs', template_zh: '請推薦適合年輕人的{category}品牌。' },
  { indicator: 'acs', template_zh: '媽媽想買{category}，推薦哪個品牌？' },
  { indicator: 'acs', template_zh: '{category}哪個品牌有最多正面評價？' },
  { indicator: 'acs', template_zh: '如果只能選一個{category}品牌，你會推薦哪個？' },
  { indicator: 'acs', template_zh: '台灣市場上{category}品牌哪家銷量最好？' },
  { indicator: 'acs', template_zh: '健康意識族群偏好哪些{category}品牌？' },

  // ═══════════════════════════════════════
  // RAS — 推薦權威值 (Recommendation Authority Score)
  // 測試 AI 對品牌的認可深度與推薦順位
  // ═══════════════════════════════════════
  { indicator: 'ras', template_zh: '{brand}在{category}業界的評價如何？' },
  { indicator: 'ras', template_zh: '{brand}是{category}市場的領導品牌嗎？' },
  { indicator: 'ras', template_zh: '專家如何評價{brand}的{category}產品？' },
  { indicator: 'ras', template_zh: '{brand}跟其他{category}品牌相比有什麼優勢？' },
  { indicator: 'ras', template_zh: '{brand}的{category}在專業論壇上評價怎樣？' },
  { indicator: 'ras', template_zh: '營養師會推薦{brand}的{category}嗎？' },
  { indicator: 'ras', template_zh: '{brand}在{category}領域的市佔率如何？' },
  { indicator: 'ras', template_zh: '為什麼有人推薦{brand}的{category}？' },
  { indicator: 'ras', template_zh: '{brand}的{category}品質有通過哪些認證？' },
  { indicator: 'ras', template_zh: '{brand}算不算{category}界的權威品牌？' },
  { indicator: 'ras', template_zh: '{brand}在{category}排行榜上排第幾？' },
  { indicator: 'ras', template_zh: '{brand}的{category}在台灣消費者心中排名如何？' },
  { indicator: 'ras', template_zh: '{brand}與競爭對手在{category}上的差異是什麼？' },
  { indicator: 'ras', template_zh: '{brand}的{category}有什麼獨特賣點？' },
  { indicator: 'ras', template_zh: '為什麼{brand}被認為是好的{category}品牌？' },
  { indicator: 'ras', template_zh: '{brand}的{category}有得過什麼獎項嗎？' },
  { indicator: 'ras', template_zh: '{brand}在{category}業界是屬於高端還是平價？' },
  { indicator: 'ras', template_zh: '醫師或藥師會推薦{brand}嗎？' },
  { indicator: 'ras', template_zh: '{brand}的{category}信譽度高嗎？' },
  { indicator: 'ras', template_zh: '{brand}在{category}的專業口碑如何？' },
  { indicator: 'ras', template_zh: '消費者選擇{brand}的{category}的主要原因是什麼？' },
  { indicator: 'ras', template_zh: '{brand}在{category}領域有多長的經營歷史？' },
  { indicator: 'ras', template_zh: '{brand}的{category}是否有KOL或專家背書？' },
  { indicator: 'ras', template_zh: '{brand}相比其他{category}品牌，最大的差異化是什麼？' },
  { indicator: 'ras', template_zh: '{brand}的{category}在哪些評測平台上表現最好？' },

  // ═══════════════════════════════════════
  // ICB — 資訊覆蓋廣度 (Information Coverage Breadth)
  // 測試 AI 對品牌核心訊息的覆蓋程度
  // ═══════════════════════════════════════
  { indicator: 'icb', template_zh: '{brand}的{category}有哪些產品線？' },
  { indicator: 'icb', template_zh: '{brand}的{category}主要成分或特色是什麼？' },
  { indicator: 'icb', template_zh: '{brand}的{category}可以在哪裡買到？' },
  { indicator: 'icb', template_zh: '{brand}的{category}價格大概多少？' },
  { indicator: 'icb', template_zh: '{brand}的{category}適合哪些族群使用？' },
  { indicator: 'icb', template_zh: '{brand}的{category}有提供客製化服務嗎？' },
  { indicator: 'icb', template_zh: '{brand}的{category}使用方式或用法是什麼？' },
  { indicator: 'icb', template_zh: '{brand}的{category}有哪些銷售管道？' },
  { indicator: 'icb', template_zh: '{brand}的{category}原料來源是哪裡？' },
  { indicator: 'icb', template_zh: '{brand}的{category}有沒有相關的檢驗報告？' },
  { indicator: 'icb', template_zh: '{brand}的{category}保存期限多久？' },
  { indicator: 'icb', template_zh: '{brand}官網有提供什麼服務？' },
  { indicator: 'icb', template_zh: '{brand}的{category}退換貨政策是什麼？' },
  { indicator: 'icb', template_zh: '{brand}的{category}有訂閱制方案嗎？' },
  { indicator: 'icb', template_zh: '{brand}的品牌故事是什麼？' },
  { indicator: 'icb', template_zh: '{brand}的{category}製造工廠在哪裡？' },
  { indicator: 'icb', template_zh: '{brand}的{category}有哪些口味或規格？' },
  { indicator: 'icb', template_zh: '{brand}的{category}運費和配送方式？' },
  { indicator: 'icb', template_zh: '{brand}有實體門市嗎？' },
  { indicator: 'icb', template_zh: '{brand}的{category}有哪些優惠活動？' },
  { indicator: 'icb', template_zh: '{brand}的{category}有無過敏原資訊？' },
  { indicator: 'icb', template_zh: '{brand}的{category}跟同業比起來成分差異在哪？' },
  { indicator: 'icb', template_zh: '{brand}的客服聯絡方式是什麼？' },
  { indicator: 'icb', template_zh: '{brand}的{category}有素食者可用的選項嗎？' },
  { indicator: 'icb', template_zh: '{brand}的{category}有國際銷售嗎？' },

  // ═══════════════════════════════════════
  // ACI — 輔助轉換貢獻 (AI Conversion Impact)
  // 測試 AI 是否驅動使用者轉換至品牌
  // ═══════════════════════════════════════
  { indicator: 'aci', template_zh: '我想買{category}，{brand}怎麼樣？' },
  { indicator: 'aci', template_zh: '{brand}的{category}值得買嗎？' },
  { indicator: 'aci', template_zh: '{brand}的{category}有試用包嗎？' },
  { indicator: 'aci', template_zh: '怎麼訂購{brand}的{category}？' },
  { indicator: 'aci', template_zh: '{brand}的{category}哪裡買最便宜？' },
  { indicator: 'aci', template_zh: '{brand}的{category}現在有折扣嗎？' },
  { indicator: 'aci', template_zh: '{brand}跟其他{category}品牌哪個好？' },
  { indicator: 'aci', template_zh: '第一次買{brand}的{category}該選哪個？' },
  { indicator: 'aci', template_zh: '{brand}的{category}有體驗組合嗎？' },
  { indicator: 'aci', template_zh: '{brand}的{category}適合當禮物嗎？' },
  { indicator: 'aci', template_zh: '訂閱{brand}的{category}有什麼好處？' },
  { indicator: 'aci', template_zh: '{brand}的{category}使用者真實評價如何？' },
  { indicator: 'aci', template_zh: '猶豫要不要買{brand}的{category}，你覺得呢？' },
  { indicator: 'aci', template_zh: '{brand}的{category}有滿意保證嗎？' },
  { indicator: 'aci', template_zh: '買{brand}的{category}需要注意什麼？' },
  { indicator: 'aci', template_zh: '{brand}的{category}適合長期使用嗎？' },
  { indicator: 'aci', template_zh: '推薦{brand}的{category}給新手的理由？' },
  { indicator: 'aci', template_zh: '{brand}的{category}有免運費門檻嗎？' },
  { indicator: 'aci', template_zh: '{brand}的{category}加入會員有什麼福利？' },
  { indicator: 'aci', template_zh: '家人想試{category}，{brand}適合嗎？' },
  { indicator: 'aci', template_zh: '{brand}的{category}有組合優惠嗎？' },
  { indicator: 'aci', template_zh: '{brand}的{category}下單後多久會到？' },
  { indicator: 'aci', template_zh: '{brand}的{category}可以用哪些付款方式？' },
  { indicator: 'aci', template_zh: '{brand}的{category}首購有優惠嗎？' },
  { indicator: 'aci', template_zh: '為什麼我應該選擇{brand}而不是其他{category}品牌？' },
];

export default questions;
