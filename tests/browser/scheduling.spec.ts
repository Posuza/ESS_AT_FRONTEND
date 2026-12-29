import { test, expect } from "@playwright/test";

// Cases register their own mocks later; any unmatched API or external call fails locally.
test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== "http://127.0.0.1:4175" || url.pathname.startsWith("/api/")) return route.abort();
    return route.continue();
  });
});

test("HR creates a weekday batch and edits a future day without changing identity",async({page})=>{
  const requests:unknown[]=[];
  let items:Record<string,unknown>[]=[];
  await page.route("**/api/schedule-planning/hr/catalog/**",async route=>{
    const url=new URL(route.request().url());
    const method=route.request().method();
    const resource=url.pathname.split("/catalog/")[1];
    if(method==="GET"){
      const data=resource==="employee-groups"?[{employee_group_code:"WC1",employee_group_name:"Office",is_active:1}]:resource==="group-shifts"?[]:items;
      return route.fulfill({json:data});
    }
    const body=route.request().postDataJSON();
    requests.push(body);
    if(method==="POST"&&resource==="calendar-items/bulk"){
      items=body.items.map((row:Record<string,unknown>,i:number)=>({...row,calendar_item_code:"CI"+(i+1)}));
      return route.fulfill({status:201,json:items});
    }
    if(method==="PUT"&&resource.startsWith("calendar-items/")){
      const {expected,...values}=body;
      const code=resource.split("/").pop();
      items=items.map(row=>row.calendar_item_code===code?{...row,...values}:row);
      return route.fulfill({json:items.find(row=>row.calendar_item_code===code)});
    }
    return route.fulfill({status:500,json:{detail:"Unexpected request"}});
  });
  await page.goto("/tests/browser/fixture.html");
  await page.getByLabel("เดือน",{exact:true}).fill("2099-01");
  await page.getByLabel("กลุ่ม",{exact:true}).selectOption("WC1");
  await page.getByRole("button",{name:"เพิ่มหลายวัน",exact:true}).click();
  const dialog=page.getByRole("dialog");
  await dialog.getByLabel("ประเภทวัน",{exact:true}).selectOption("OFF");
  await dialog.getByLabel("ถึงวันที่",{exact:true}).fill("2099-01-03");
  await dialog.getByRole("button",{name:"บันทึก",exact:true}).click();
  await expect(page.getByText("บันทึกสำเร็จ",{exact:true})).toBeVisible();
  expect(requests[0]).toEqual({items:["2099-01-01","2099-01-02","2099-01-03"].map(work_date=>({employee_group_code:"WC1",work_date,day_type:"OFF",group_shift_code:null,remark:null}))});
  await page.getByRole("row").filter({hasText:"2099-01-01"}).getByRole("button",{name:"แก้ไข",exact:true}).click();
  await expect(dialog.getByLabel("วันที่",{exact:true})).toBeDisabled();
  await dialog.getByLabel("ประเภทวัน",{exact:true}).selectOption("HOLIDAY");
  await dialog.getByRole("button",{name:"บันทึก",exact:true}).click();
  await expect(dialog).toHaveCount(0);
  expect(requests[1]).toMatchObject({work_date:"2099-01-01",employee_group_code:"WC1",day_type:"HOLIDAY",expected:{day_type:"OFF",work_date:"2099-01-01"}});
});

test("team overnight calendar and fixed OT request use correct work date and minutes",async({page})=>{
  const day="2099-01-04";
  const schedule={employee_code:"TEST01",work_date:day,assignment_code:"EGA1",employee_group_code:"WC1",calendar_item_code:"CI1",group_shift_code:"B-N-3/3-HALF-SECOND-V1",shift_name:"Night",day_type:"WORK",base_day_type:"WORK_HALF_SECOND",duration_type:48,work_periods:[{start_at:"2099-01-05T01:30:00",end_at:"2099-01-05T06:00:00"}],overtime_periods:[],ot_type:"NONE",ot_duration:null,flexible_ot_start_at:null,adjustment_codes:[],source:"CALENDAR"};
  let request:unknown;
  await page.route("**/api/schedule-planning/team/**",async route=>{
    const path=new URL(route.request().url()).pathname;
    if(route.request().method()==="POST"){
      request=route.request().postDataJSON();
      return route.fulfill({status:201,json:{adjustment_code:"ADJ1"}});
    }
    const result=path.endsWith("/resolved-schedules")?[{work_date:day,schedule,error:null}]:path.endsWith("/resolved-schedule")?schedule:path.endsWith("/employee-group-assignments")?[{assignment_code:"EGA1",employee_code:"TEST01",employee_group_code:"WC1"}]:[];
    return route.fulfill({json:result});
  });
  await page.goto("/tests/browser/fixture.html?mode=team");
  await page.getByLabel("พนักงาน",{exact:true}).selectOption("TEST01");
  await page.getByLabel("เดือน",{exact:true}).fill("2099-01");
  await expect(page.getByRole("cell",{name:"01:30 (+1 วัน) – 06:00 (+1 วัน)",exact:true})).toBeVisible();
  await page.getByLabel("วันที่",{exact:true}).fill(day);
  await page.getByRole("button",{name:"ปรับตารางวันที่เลือก",exact:true}).click();
  const dialog=page.getByRole("dialog");
  await expect(dialog.getByLabel("รหัสมอบหมาย",{exact:true})).toHaveValue("EGA1");
  await dialog.getByLabel("ประเภทการปรับ",{exact:true}).selectOption("OT_ADD");
  await dialog.getByLabel("ประเภท OT",{exact:true}).selectOption("FIXED");
  await dialog.getByLabel("เริ่มปลายทาง",{exact:true}).fill("2099-01-05T06:00");
  await dialog.getByLabel("สิ้นสุดปลายทาง",{exact:true}).fill("2099-01-05T08:00");
  await dialog.getByLabel("เหตุผล",{exact:true}).fill("Test overnight OT");
  await dialog.getByRole("button",{name:"บันทึก",exact:true}).click();
  await expect(dialog).toHaveCount(0);
  expect(request).toMatchObject({assignment_code:"EGA1",adjustment_type:"OT_ADD",from_calendar_item_code:"CI1",to_calendar_item_code:"CI1",from_start_at:null,from_end_at:null,ot_mode:"FIXED",ot_duration:120,to_start_at:"2099-01-05T06:00:00",to_end_at:"2099-01-05T08:00:00"});
});
