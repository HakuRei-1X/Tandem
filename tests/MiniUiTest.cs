// Exercise the real status form off screen. Never start Tandem or open the user's files.
using System;
using System.IO;
using System.Drawing;
using System.Windows.Forms;
using System.Reflection;

class MiniUiTest : Mini {
  static int good,bad;
  static void Check(bool ok,string label){
    if(ok)good++;else bad++;
    Console.WriteLine((ok?"PASS ":"FAIL ")+label);
  }
  MiniUiTest(Rectangle screen,string path) : base(screen,path) {}
  static readonly BindingFlags Private=BindingFlags.Instance|BindingFlags.NonPublic;
  T Get<T>(string name){return (T)typeof(Mini).GetField(name,Private).GetValue(this);}
  int HitAt(Point p){return (int)typeof(Mini).GetMethod("Hit",Private).Invoke(this,new object[]{p});}
  int P(double n){return (int)Math.Round(n*Get<float>("k"));}
  MouseEventArgs Btn(int x,int y){return new MouseEventArgs(MouseButtons.Left,1,x,y,0);}
  void Fold(){
    Rectangle r=Get<Rectangle>("foldBox");
    MouseEventArgs e=Btn(r.X+r.Width/2,r.Y+r.Height/2);
    if(HitAt(e.Location)!=-4)throw new Exception("Missing collapse control");
    OnMouseDown(e);OnMouseUp(e);
  }
  void ResizeFrom(int x,int delta){
    OnMouseDown(Btn(x,P(14)));
    if(Get<int>("edge")==0)throw new Exception("Missing resize edge");
    OnMouseMove(Btn(x+P(delta),P(14)));
    if(!Get<bool>("moved"))throw new Exception("Resize did not start");
    OnMouseUp(Btn(x,P(14)));
  }
  void Draw(string file){
    using(var image=new Bitmap(Width,Height)){
      DrawToBitmap(image,ClientRectangle);image.Save(file,System.Drawing.Imaging.ImageFormat.Png);
    }
  }
  static object Sample(bool still){
    string input=@"{'now':90000,'codex':{'usage':{'week':0.9,'five':0.42}},'mini':{'more':2,'see':85,'limits':true,'still':STILL,'rows':[
      {'id':'a','name':'Review trail descriptions','who':'Opus','state':'ask','doing':'Needs your OK'},
      {'id':'b','name':'Map legend','who':'Codex','state':'work','doing':'Checking the labels','since':49000},
      {'id':'c','name':'Welcome page','who':'Opus','state':'done','doing':'Finished','since':88000}
    ]}}";
    return Api.Parse(input.Replace('\'','"').Replace("STILL",still?"true":"false"));
  }
  [STAThread] public static int Main(string[] args){
    try{
      var screen=Screen.PrimaryScreen.WorkingArea;
      string place=Path.Combine(args[0],"sample.txt");
      int width;
      using(var m=new MiniUiTest(screen,place)){
        m.SetData(Sample(false));int full=m.Height,bottom=m.Bottom;
        Check(!m.Visible&&full>m.P(180),"test form stays hidden with activity and meters");
        Check(m.HitAt(new Point(m.P(24),m.P(51)))==0,"first chat remains selectable");
        Check(m.HitAt(new Point(m.Width-m.P(20),m.P(18)))==-1,"Close and collapse are separate controls");
        m.Draw(Path.Combine(args[0],"status.png"));
        m.Fold();int compact=m.Height;
        Check(compact==m.P(38)&&m.Bottom==bottom,"collapse to one line keeps the bottom edge in place");
        Check(m.HitAt(new Point(m.P(24),m.P(51)))==-2,"hidden rows cannot be clicked");
        m.SetData(Sample(false));
        Check(m.Height==compact,"incoming updates respect compact mode");
        m.ResizeFrom(2,-66);width=m.Width;
        Check(width==m.P(340)+m.P(66)&&m.Height==compact,"left resize edge changes width only");
        m.Draw(Path.Combine(args[0],"short.png"));
      }
      using(var m=new MiniUiTest(screen,place)){
        m.SetData(Sample(true));Check(Math.Abs(m.Width-width)<=1&&m.Height==m.P(38),"width and collapsed state survive reopening");
        m.Fold();Check(m.Height>m.P(180),"expand brings back the chats and usage limits");
        Check(Math.Abs(m.Opacity-.85)<.015&&m.Get<bool>("still")&&!m.Get<Timer>("anim").Enabled,"reduced motion applies opacity immediately");
        m.ResizeFrom(m.Width-2,-450);Check(m.Width==m.P(300),"right edge respects minimum width");
        m.Draw(Path.Combine(args[0],"narrow.png"));
        m.ResizeFrom(m.Width-2,650);Check(m.Width==m.P(540)&&screen.Contains(m.Bounds),"large resize stays on screen");
        m.SetData(Api.Parse("{\"mini\":{\"rows\":[]}}"));
        Check(m.Height==m.P(38)+m.P(30)+m.P(6),"idle mode leaves no empty rows");
      }
      File.WriteAllText(place,(screen.Left+20)+","+(screen.Bottom-40));
      using(var m=new MiniUiTest(screen,place)){
        m.SetData(Sample(false));Check(m.Width==m.P(340)&&m.Left==screen.Left+20,"restore an existing two-field position");
      }
      var a=new Rectangle(-1280,0,1280,720);
      Check(PopOut.Fit(new Rectangle(-1440,-20,1600,940),a)==a,"restored floating chat fits a smaller monitor");
      var b=new Rectangle(-1240,30,410,480);
      Check(PopOut.Fit(b,a)==b,"valid floating chat position stays unchanged");
      Check(a.Contains(PopOut.Fit(new Rectangle(-35,700,245,195),a)),"chat controls stay above the taskbar");
    }catch(Exception e){bad++;Console.WriteLine("FAIL "+e);}
    Console.WriteLine(good+" passed, "+bad+" failed");
    return bad>0?1:0;
  }
}
